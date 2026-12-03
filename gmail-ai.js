/**
 * Organiza+ | Motor de IA para Interpretação de E-mails e Priorização Inteligente
 * Suporta:
 *  1) Google Gemini API (interpretação contextual real via LLM com JSON estruturado)
 *  2) Motor NLP Contextual em Português (análise local inteligente, sem inventar dados)
 *  3) Sistema de Prioridade Contextual + Detecção de Duplicatas, Alterações e Cancelamentos
 */

(function (global) {
  "use strict";

  const EMAIL_CLASSIFICATIONS = [
    "Trabalhos acadêmicos",
    "Provas e avaliações",
    "Reuniões",
    "Compromissos pessoais",
    "Eventos",
    "Prazos de entrega",
    "Atividades profissionais",
    "Comunicados importantes"
  ];

  const MONTHS_PT = {
    janeiro: 1, jan: 1,
    fevereiro: 2, fev: 2,
    marco: 3, mar: 3,
    abril: 4, abr: 4,
    maio: 5, mai: 5,
    junho: 6, jun: 6,
    julho: 7, jul: 7,
    agosto: 8, ago: 8,
    setembro: 9, set: 9,
    outubro: 10, out: 10,
    novembro: 11, nov: 11,
    dezembro: 12, dez: 12
  };

  const WEEKDAYS_PT = {
    domingo: 0,
    segunda: 1, "segunda-feira": 1,
    terca: 2, "terca-feira": 2,
    quarta: 3, "quarta-feira": 3,
    quinta: 4, "quinta-feira": 4,
    sexta: 5, "sexta-feira": 5,
    sabado: 6
  };

  function stripAccents(text) {
    return String(text || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function normalizeText(text) {
    return stripAccents(text).toLowerCase().trim();
  }

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseISODate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function addDays(date, amount) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + amount);
    return copy;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function cleanTitleCase(str) {
    const s = String(str || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function tokenizeMeaningful(str) {
    const stop = new Set([
      "de", "da", "do", "das", "dos", "para", "por", "com", "sem", "em", "no", "na", "nos", "nas",
      "um", "uma", "o", "a", "os", "as", "e", "ou", "que", "ate", "sobre", "entrega", "prazo",
      "reuniao", "trabalho", "prova", "atividade", "evento", "compromisso", "apresentacao"
    ]);
    return normalizeText(str)
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stop.has(w));
  }

  function computeTitleSimilarity(a, b) {
    const tokensA = new Set(tokenizeMeaningful(a));
    const tokensB = new Set(tokenizeMeaningful(b));
    if (tokensA.size === 0 || tokensB.size === 0) return 0;
    let common = 0;
    tokensA.forEach((t) => {
      if (tokensB.has(t)) common += 1;
    });
    return common / Math.max(tokensA.size, tokensB.size);
  }

  /* ==================== 1. FILTRO DE RUÍDO / SPAM / PROPAGANDA ==================== */

  function prefilterNoiseEmail(email) {
    const labels = Array.isArray(email.labelIds) ? email.labelIds : [];
    const normSub = normalizeText(email.subject);
    const normBody = normalizeText(email.bodyText || email.snippet);
    const normAll = `${normSub} ${normBody}`;
    const normFrom = normalizeText(`${email.fromName || ""} ${email.fromEmail || ""}`);

    if (labels.includes("SPAM") || labels.includes("TRASH")) {
      return { isNoise: true, reason: "Mensagem marcada como spam ou lixeira." };
    }

    const strongActionSignals = [
      "prova", "avaliacao", "exame", "trabalho", "entrega", "prazo", "deadline",
      "reuniao", "meeting", "entrevista", "consulta", "agendamento", "apresentacao",
      "projeto", "seminario", "aula", "turma", "professor", "cliente", "cancelad",
      "adiad", "remarcad", "convite", "invite", "zoom", "meet.google", "teams.microsoft"
    ];
    const hasStrongSignal = strongActionSignals.some((kw) => normAll.includes(kw));

    if ((labels.includes("CATEGORY_PROMOTIONS") || labels.includes("CATEGORY_SOCIAL")) && !hasStrongSignal) {
      return { isNoise: true, reason: "E-mail promocional ou social sem compromisso identificável." };
    }

    const promoPatterns = [
      "black friday", "cupom de desconto", "frete gratis", "aproveite agora", "oferta imperdivel",
      "liquida", "cashback", "promocao valida", "compre agora", "ultimas unidades",
      "codigo de verificacao", "codigo de seguranca", "verification code", "one-time password",
      "redefinicao de senha", "password reset", "novo login detectado", "newsletter"
    ];

    const hasPromo = promoPatterns.some((p) => normAll.includes(p));
    const hasUnsubscribe = Boolean(email.listUnsubscribe) || normBody.includes("descadastrar") || normBody.includes("unsubscribe");

    if (hasPromo && !hasStrongSignal) {
      return { isNoise: true, reason: "Propaganda, newsletter ou notificação automática ignorada." };
    }

    if (hasUnsubscribe && !hasStrongSignal && (normFrom.includes("noreply") || normFrom.includes("no-reply") || normFrom.includes("marketing"))) {
      return { isNoise: true, reason: "Mensagem automática de marketing/informativo sem ação." };
    }

    if (!normSub && !normBody) {
      return { isNoise: true, reason: "E-mail sem conteúdo textual analisável." };
    }

    return { isNoise: false, reason: null };
  }

  /* ==================== 2. EXTRAÇÃO CONTEXTUAL DE DATAS E HORÁRIOS ==================== */

  function extractTimeInfo(text) {
    const norm = normalizeText(text);

    // Intervalo: "das 14h às 16h", "de 14:00 as 15:30", "14h30 - 16h00"
    const rangeRegex = /(?:das|de)?\s*(\d{1,2})(?:h|:)(\d{2})?\s*(?:h|horas)?\s*(?:as|a|ate|-)\s*(\d{1,2})(?:h|:)(\d{2})?\s*(?:h|horas)?/i;
    const rangeMatch = norm.match(rangeRegex);
    if (rangeMatch) {
      const h1 = Number(rangeMatch[1]);
      const m1 = Number(rangeMatch[2] || 0);
      const h2 = Number(rangeMatch[3]);
      const m2 = Number(rangeMatch[4] || 0);
      if (h1 <= 23 && m1 <= 59 && h2 <= 23 && m2 <= 59) {
        const startMins = h1 * 60 + m1;
        const endMins = h2 * 60 + m2;
        const duration = endMins > startMins ? Math.min(480, endMins - startMins) : null;
        return {
          time: `${pad2(h1)}:${pad2(m1)}`,
          endTime: `${pad2(h2)}:${pad2(m2)}`,
          duration,
          ambiguous: false
        };
      }
    }

    // Horário único explícito: "às 19h30", "19:30", "as 14h", "até 23h59", "14 horas"
    const singleRegex = /(?:as|a partir das|ate(?: as)?|horario:?|hora:?)?\s*\b(\d{1,2})(?:h(\d{2})?|:(\d{2})|\s*horas?)\b/i;
    const m = norm.match(singleRegex);
    if (m) {
      const hour = Number(m[1]);
      const min = Number(m[2] || m[3] || 0);
      if (hour >= 0 && hour <= 23 && min >= 0 && min <= 59) {
        return {
          time: `${pad2(hour)}:${pad2(min)}`,
          endTime: null,
          duration: null,
          ambiguous: false
        };
      }
    }

    // Período vago ("pela manhã", "à tarde", "à noite") -> marca como ambíguo/sem horário exato
    if (/\b(pela manha|de manha|a tarde|de tarde|a noite|de noite)\b/.test(norm)) {
      return { time: null, endTime: null, duration: null, ambiguous: true, vagueHint: "Período do dia mencionado sem horário exato" };
    }

    return { time: null, endTime: null, duration: null, ambiguous: false };
  }

  function extractDurationMinutes(text) {
    const norm = normalizeText(text);
    const hm = norm.match(/duracao(?:\s+estimada)?(?:\s+de)?\s*(\d{1,2})\s*h(?:oras?)?(?:\s*e\s*(\d{1,2})\s*min)?/);
    if (hm) {
      return Math.min(480, Number(hm[1]) * 60 + Number(hm[2] || 0));
    }
    if (/1\s*hora\s*e\s*meia/.test(norm)) return 90;
    const minM = norm.match(/(?:duracao|tempo estimado|leva cerca de|aproximadamente)\s*(?:de)?\s*(\d{2,3})\s*min/);
    if (minM) {
      return Math.min(480, Math.max(10, Number(minM[1])));
    }
    return null;
  }

  function inferYearForMonthDay(month, day, refDate) {
    const refYear = refDate.getFullYear();
    const candidateThisYear = new Date(refYear, month - 1, day);
    if (candidateThisYear.getMonth() !== month - 1 || candidateThisYear.getDate() !== day) {
      return null;
    }
    // Se a data é mais de 60 dias anterior à data de referência (ex.: email em dezembro falando de janeiro), assume próximo ano
    const diffDays = (candidateThisYear.getTime() - refDate.getTime()) / (24 * 60 * 60 * 1000);
    if (diffDays < -60) {
      return new Date(refYear + 1, month - 1, day);
    }
    return candidateThisYear;
  }

  function extractDatesFromClause(clauseText, referenceDate) {
    const norm = normalizeText(clauseText);
    const results = [];
    const ref = referenceDate || new Date();

    // 1) ISO YYYY-MM-DD
    const isoRe = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;
    let m;
    while ((m = isoRe.exec(norm)) !== null) {
      const dt = parseISODate(`${m[1]}-${m[2]}-${m[3]}`);
      if (dt) results.push({ date: toISODate(dt), raw: m[0], ambiguous: false, index: m.index });
    }

    // 2) DD/MM/YYYY ou DD/MM/YY ou DD/MM
    const brRe = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g;
    while ((m = brRe.exec(norm)) !== null) {
      const day = Number(m[1]);
      const month = Number(m[2]);
      if (month < 1 || month > 12 || day < 1 || day > 31) continue;
      let dt = null;
      if (m[3]) {
        const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
        dt = new Date(year, month - 1, day);
        if (dt.getMonth() !== month - 1 || dt.getDate() !== day) dt = null;
      } else {
        dt = inferYearForMonthDay(month, day, ref);
      }
      if (dt) results.push({ date: toISODate(dt), raw: m[0], ambiguous: false, index: m.index });
    }

    // 3) "18 de dezembro [de 2026]"
    const monthNamesPattern = Object.keys(MONTHS_PT).join("|");
    const ptMonthRe = new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${monthNamesPattern})(?:\\s+de\\s+(20\\d{2}))?\\b`, "g");
    while ((m = ptMonthRe.exec(norm)) !== null) {
      const day = Number(m[1]);
      const month = MONTHS_PT[m[2]];
      if (!month || day < 1 || day > 31) continue;
      let dt = null;
      if (m[3]) {
        dt = new Date(Number(m[3]), month - 1, day);
        if (dt.getMonth() !== month - 1 || dt.getDate() !== day) dt = null;
      } else {
        dt = inferYearForMonthDay(month, day, ref);
      }
      if (dt) results.push({ date: toISODate(dt), raw: m[0], ambiguous: false, index: m.index });
    }

    // 4) "dia 18" sem mês explícito (apenas se nenhuma data completa foi achada nessa cláusula)
    if (results.length === 0) {
      const dayOnlyRe = /\bdia\s+(\d{1,2})\b/g;
      while ((m = dayOnlyRe.exec(norm)) !== null) {
        const day = Number(m[1]);
        if (day >= 1 && day <= 31) {
          let month = ref.getMonth();
          let year = ref.getFullYear();
          if (day < ref.getDate()) {
            month += 1;
            if (month > 11) {
              month = 0;
              year += 1;
            }
          }
          const dt = new Date(year, month, day);
          if (dt.getMonth() === month && dt.getDate() === day) {
            results.push({ date: toISODate(dt), raw: m[0], ambiguous: true, index: m.index });
          }
        }
      }
    }

    // 5) Relativos ("depois de amanhã", "amanhã", "hoje", "próxima sexta")
    if (results.length === 0) {
      if (/\bdepois de amanha\b/.test(norm)) {
        results.push({ date: toISODate(addDays(ref, 2)), raw: "depois de amanhã", ambiguous: false, index: 0 });
      } else if (/\bamanha\b/.test(norm)) {
        results.push({ date: toISODate(addDays(ref, 1)), raw: "amanhã", ambiguous: false, index: 0 });
      } else if (/\bhoje\b/.test(norm)) {
        results.push({ date: toISODate(ref), raw: "hoje", ambiguous: false, index: 0 });
      } else {
        const wdPattern = Object.keys(WEEKDAYS_PT).join("|");
        const wdRe = new RegExp(`\\b(?:proxima?|nesta?|na|para)\\s+(${wdPattern})\\b`);
        const wMatch = norm.match(wdRe);
        if (wMatch) {
          const targetWd = WEEKDAYS_PT[wMatch[1]];
          let delta = (targetWd - ref.getDay() + 7) % 7;
          if (delta === 0) delta = 7;
          results.push({ date: toISODate(addDays(ref, delta)), raw: wMatch[0], ambiguous: true, index: wMatch.index || 0 });
        }
      }
    }

    // Remover duplicatas mantendo ordem
    const seen = new Set();
    return results.filter((r) => {
      if (seen.has(r.date)) return false;
      seen.add(r.date);
      return true;
    });
  }

  function hasAmbiguousDatePhrase(text) {
    const norm = normalizeText(text);
    return /\b(a definir|em breve|proxima semana|semana que vem|mes que vem|data provisoria|a confirmar)\b/.test(norm);
  }

  /* ==================== 3. LOCAL, LINK, RESPONSÁVEL & CLASSIFICAÇÃO ==================== */

  function extractLocationOrLink(text) {
    const raw = String(text || "");
    const meetMatch = raw.match(/https?:\/\/(?:meet\.google\.com|zoom\.us|us\d+web\.zoom\.us|teams\.microsoft\.com|whereby\.com)[^\s<>"')]+/i);
    if (meetMatch) return meetMatch[0];

    const anyMeetingUrl = raw.match(/https?:\/\/[^\s<>"')]+(?:meet|zoom|call|sala|webinar|live|video)[^\s<>"')]+/i);
    if (anyMeetingUrl) return anyMeetingUrl[0];

    const locMatch = raw.match(/(?:local|sala|audit[oó]rio|bloco|laborat[oó]rio|endere[cç]o)\s*[:\-]?\s*([A-Za-zÀ-ÿ0-9º°ª\s,.\-\/]{3,60})/i);
    if (locMatch) {
      return locMatch[0].replace(/\s+/g, " ").trim().replace(/[.,;]+$/, "");
    }

    if (/\b(online|remoto|virtual|videoconferencia)\b/i.test(stripAccents(raw))) {
      return "Online / Videoconferência";
    }
    return null;
  }

  function extractResponsible(email) {
    const body = String(email.bodyText || email.snippet || "");
    const fromName = String(email.fromName || "").trim();
    const profMatch = body.match(/\b(?:Prof(?:\.|essor|essora)?|Dr(?:\.|a)?|Coordena[çc][ãa]o|Cliente)\s+[A-ZÀ-Ÿ][A-Za-zÀ-ÿ]+(?:\s+[A-ZÀ-Ÿ][A-Za-zÀ-ÿ]+)?/);
    if (fromName && !fromName.includes("@")) {
      return fromName;
    }
    if (profMatch) return profMatch[0].trim();
    if (email.fromEmail) return email.fromEmail;
    return "Remetente não identificado";
  }

  function detectIntent(text) {
    const norm = normalizeText(text);
    if (/\b(cancelad[oa]|cancelamento|foi suspens[oa]|desmarcad[oa]|nao havera mais)\b/.test(norm)) {
      return "cancel";
    }
    if (/\b(adiad[oa]|remarcad[oa]|alterad[oa]|alteracao de data|alteracao de horario|novo horario|nova data|mudanca de data|transferid[oa] para)\b/.test(norm)) {
      return "update";
    }
    return "create";
  }

  function classifyText(text, categoriesMap) {
    const norm = normalizeText(text);
    const categories = Object.values(categoriesMap || {});

    const findCat = (preferredIds, fallbackId) => {
      for (const id of preferredIds) {
        if (categoriesMap && categoriesMap[id]) return id;
      }
      const byLabel = categories.find((c) => preferredIds.some((p) => normalizeText(c.label).includes(p)));
      if (byLabel) return byLabel.id;
      return categoriesMap && categoriesMap[fallbackId] ? fallbackId : (categories[0]?.id || "outros");
    };

    if (/\b(prova|avaliacao|exame|simulado|teste|recuperacao|p1|p2)\b/.test(norm)) {
      return {
        classification: "Provas e avaliações",
        type: "Prova",
        category: findCat(["provas", "estudos"], "estudos")
      };
    }

    if (/\b(trabalho|relatorio|monografia|tcc|artigo|seminario|exercicio|lista de exercicios|atividade academica)\b/.test(norm) ||
        (/\b(turma|professor|disciplina|materia|faculdade|escola|universidade|curso)\b/.test(norm) && /\b(entreg|apresent|projeto)\b/.test(norm))) {
      return {
        classification: "Trabalhos acadêmicos",
        type: "Trabalho",
        category: findCat(["trabalhos", "estudos"], "estudos")
      };
    }

    if (/\b(reuniao|meeting|alinhamento|call|videoconferencia|daily|sprint|entrevista|banca)\b/.test(norm)) {
      return {
        classification: "Reuniões",
        type: "Reunião",
        category: findCat(["projetos", "trabalhos"], "trabalhos")
      };
    }

    if (/\b(prazo|deadline|entregar ate|entrega ate|vencimento|submissao)\b/.test(norm)) {
      return {
        classification: "Prazos de entrega",
        type: "Trabalho",
        category: findCat(["trabalhos", "projetos"], "trabalhos")
      };
    }

    if (/\b(cliente|demanda|deploy|sprint|orcamento|proposta|contrato|relatorio mensal|empresa)\b/.test(norm)) {
      return {
        classification: "Atividades profissionais",
        type: "Tarefa",
        category: findCat(["trabalhos", "projetos"], "trabalhos")
      };
    }

    if (/\b(consulta|medico|dentista|exame medico|aniversario|jantar|academia|viagem|familia|pessoal)\b/.test(norm)) {
      return {
        classification: "Compromissos pessoais",
        type: "Compromisso",
        category: findCat(["pessoal"], "pessoal")
      };
    }

    if (/\b(evento|palestra|workshop|congresso|feira|webinar|cerimonia|formatura|hackathon)\b/.test(norm)) {
      return {
        classification: "Eventos",
        type: "Evento",
        category: findCat(["pessoal", "estudos", "outros"], "outros")
      };
    }

    return {
      classification: "Comunicados importantes",
      type: "Comunicado",
      category: findCat(["estudos", "outros"], "outros")
    };
  }

  /* ==================== 4. PRIORIDADE CONTEXTUAL INTELIGENTE ==================== */

  function computeSmartEmailPriority(activity, existingTasks, referenceDateStr) {
    const today = parseISODate(referenceDateStr) || new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const dueDt = parseISODate(activity.date);
    const daysLeft = dueDt ? Math.round((dueDt.getTime() - todayStart) / (24 * 60 * 60 * 1000)) : null;

    let score = 0;
    const reasons = [];

    // 1. Proximidade do prazo
    if (daysLeft !== null) {
      if (daysLeft <= 0) {
        score += 50;
        reasons.push("prazo imediato (hoje ou vencido)");
      } else if (daysLeft <= 2) {
        score += 42;
        reasons.push(`entrega em ${daysLeft} dia(s)`);
      } else if (daysLeft <= 5) {
        score += 28;
        reasons.push(`prazo próximo (${daysLeft} dias)`);
      } else if (daysLeft <= 12) {
        score += 14;
        reasons.push(`prazo em ${daysLeft} dias`);
      } else {
        score += 4;
        reasons.push(`prazo distante (${daysLeft} dias)`);
      }
    } else {
      score += 18;
      reasons.push("data ainda não confirmada");
    }

    // 2. Importância da atividade
    const highImportanceTypes = new Set(["Prova", "Trabalho", "Projeto", "Reunião"]);
    if (activity.classification === "Provas e avaliações" || activity.type === "Prova") {
      score += 24;
      reasons.push("avaliação acadêmica");
    } else if (highImportanceTypes.has(activity.type) || activity.classification === "Trabalhos acadêmicos" || activity.classification === "Atividades profissionais") {
      score += 16;
      reasons.push(`atividade relevante (${activity.classification || activity.type})`);
    } else if (activity.classification === "Comunicados importantes") {
      score += 10;
    }

    // 3. Urgência indicada no conteúdo
    const normContent = normalizeText(`${activity.title} ${activity.description || ""} ${activity.urgencyNotes || ""}`);
    if (/\b(urgente|impreterivelmente|obrigatori[oa]|ultimo prazo|ultima chamada|imediato|critico|indispensavel)\b/.test(normContent)) {
      score += 22;
      reasons.push("urgência explícita no conteúdo");
    }

    // 4. Tempo estimado para realização
    const dur = Number(activity.duration) || 0;
    if (dur >= 120) {
      score += 10;
      reasons.push(`requer tempo elevado (${dur} min)`);
    } else if (dur >= 60) {
      score += 5;
    }

    // 5 & 6. Carga e prioridades existentes na agenda (±2 dias)
    const pending = (existingTasks || []).filter((t) => !t.completed);
    if (dueDt) {
      let nearbyCount = 0;
      let nearbyHigh = 0;
      pending.forEach((t) => {
        const td = parseISODate(t.date);
        if (!td) return;
        const diff = Math.abs(Math.round((td.getTime() - dueDt.getTime()) / (24 * 60 * 60 * 1000)));
        if (diff <= 2) {
          nearbyCount += 1;
          if (t.priority === "alta") nearbyHigh += 1;
        }
      });

      if (nearbyCount >= 3) {
        score += 12;
        reasons.push(`agenda cheia no período (${nearbyCount} atividades próximas)`);
      } else if (nearbyCount >= 1 && nearbyHigh >= 1) {
        score += 6;
        reasons.push(`concorre com ${nearbyHigh} prioridade(s) alta(s) próxima(s)`);
      }
    }

    let priority = "baixa";
    if (score >= 60) priority = "alta";
    else if (score >= 34) priority = "media";

    const label = priority === "alta" ? "Alta" : priority === "media" ? "Média" : "Baixa";
    const reasonText = reasons.length > 0
      ? `Prioridade ${label} sugerida: ${reasons.slice(0, 3).join(", ")}.`
      : `Prioridade ${label} sugerida com base no contexto da sua rotina.`;

    return { priority, priorityReason: reasonText, score };
  }

  /* ==================== 5. DETECÇÃO DE DUPLICATAS E ALTERAÇÕES ==================== */

  function detectExistingMatch(activity, existingTasks) {
    const tasks = Array.isArray(existingTasks) ? existingTasks : [];
    const targetDate = parseISODate(activity.date);

    let bestMatch = null;
    let bestScore = 0;

    for (const task of tasks) {
      // Correspondência exata de thread ou e-mail
      if (task.gmailMeta && activity.threadId && task.gmailMeta.threadId === activity.threadId) {
        const sameRole = !activity.eventRole || !task.gmailMeta.eventRole || task.gmailMeta.eventRole === activity.eventRole;
        if (sameRole) {
          return {
            task,
            matchType: activity.intent !== "create" ? activity.intent : "duplicate",
            reason: "Mesma conversa (thread) do Gmail."
          };
        }
      }

      const sim = computeTitleSimilarity(activity.title, task.title);
      const taskDate = parseISODate(task.date);
      let closeDays = false;
      if (targetDate && taskDate) {
        const diffDays = Math.abs(Math.round((targetDate.getTime() - taskDate.getTime()) / (24 * 60 * 60 * 1000)));
        closeDays = diffDays <= 3;
      }

      const combined = sim + (closeDays ? 0.25 : 0);
      if (sim >= 0.5 && combined > bestScore) {
        bestScore = combined;
        bestMatch = task;
      }
    }

    if (bestMatch) {
      const originLabel = bestMatch.source === "gmail" ? "importada do Gmail" : "cadastrada manualmente";
      return {
        task: bestMatch,
        matchType: activity.intent !== "create" ? activity.intent : "duplicate",
        reason: `Atividade semelhante já ${originLabel}: "${bestMatch.title}" (${bestMatch.date}).`
      };
    }

    return null;
  }

  /* ==================== 6. MOTOR NLP LOCAL CONTEXTUAL (PORTUGUÊS) ==================== */

  function extractBaseTopicFromEmail(subject, bodyText) {
    const cleanSubject = String(subject || "")
      .replace(/^(re|fwd|enc|res)\s*:\s*/gi, "")
      .trim();

    const body = String(bodyText || "");
    const topicPatterns = [
      /(?:orienta[çc][õo]es\s+d[oa]|trabalho\s+de|prova\s+de|avalia[çc][ãa]o\s+de|projeto\s+de|reuni[ãa]o\s+(?:de|sobre)|entrega\s+d[oa])\s+([A-Za-zÀ-ÿ0-9\s\-]{3,55})/i
    ];
    for (const pat of topicPatterns) {
      const m = body.match(pat);
      if (m && m[0]) {
        return cleanTitleCase(m[0].replace(/[.,;!?]+$/, "").trim());
      }
    }
    return cleanSubject || "Atividade identificada por e-mail";
  }

  function detectClauseRole(clauseNorm, fullClassif) {
    if (/\b(apresentacao|apresentar|defesa|banca|seminario)\b/.test(clauseNorm)) {
      return "Apresentação";
    }
    if (/\b(entreg|envi|submet|prazo|deadline|ate o dia)\b/.test(clauseNorm)) {
      return "Prazo de entrega";
    }
    if (/\b(prova|avaliacao|exame|simulado|teste)\b/.test(clauseNorm)) {
      return "Prova / Avaliação";
    }
    if (/\b(reuniao|meeting|alinhamento|call|entrevista)\b/.test(clauseNorm)) {
      return "Reunião";
    }
    if (/\b(evento|palestra|workshop|cerimonia)\b/.test(clauseNorm)) {
      return "Evento";
    }
    return fullClassif.type || "Atividade";
  }

  function buildClauseTitle(role, baseTopic, clauseText, subject) {
    const cleanSub = String(subject || "").replace(/^(re|fwd|enc|res)\s*:\s*/gi, "").trim();
    const topic = baseTopic || cleanSub || "Atividade";
    const normTopic = normalizeText(topic);

    if (role === "Apresentação") {
      if (normTopic.includes("apresentacao")) return cleanTitleCase(topic);
      return `Apresentação: ${cleanTitleCase(topic)}`;
    }
    if (role === "Prazo de entrega") {
      if (normTopic.includes("trabalho") || normTopic.includes("projeto") || normTopic.includes("relatorio")) {
        return `Entrega: ${cleanTitleCase(topic)}`;
      }
      return `Prazo de entrega: ${cleanTitleCase(topic)}`;
    }
    if (cleanSub && cleanSub.length >= 4 && cleanSub.length <= 75) {
      return cleanTitleCase(cleanSub);
    }
    return cleanTitleCase(topic);
  }

  function extractActivitiesLocally(email, context) {
    const refSent = email.sentAt ? new Date(email.sentAt) : new Date();
    const safeRef = Number.isNaN(refSent.getTime()) ? new Date() : refSent;
    const bodyText = String(email.bodyText || email.snippet || "").trim();
    const subject = String(email.subject || "").trim();
    const fullText = `${subject}\n${bodyText}`;
    const fullNorm = normalizeText(fullText);

    // Verificar se há sinal mínimo de atividade organizacional
    const actionableSignals = [
      "trabalho", "prova", "avaliacao", "exame", "reuniao", "meeting", "entrega", "entregue",
      "prazo", "apresentacao", "projeto", "compromisso", "consulta", "evento", "palestra",
      "workshop", "entrevista", "seminario", "lembrete", "agendad", "marcad", "cancelad",
      "adiad", "remarcad", "solicita", "convite", "deadline", "ate o dia"
    ];
    const hasActionableWord = actionableSignals.some((w) => fullNorm.includes(w));
    const allDates = extractDatesFromClause(fullText, safeRef);

    if (!hasActionableWord && allDates.length === 0) {
      return {
        isRelevant: false,
        ignoreReason: "Nenhuma atividade, prazo ou compromisso identificado neste e-mail.",
        activities: []
      };
    }

    const baseClassif = classifyText(fullText, context.categories);
    const responsible = extractResponsible(email);
    const locationOrLink = extractLocationOrLink(fullText);
    const baseTopic = extractBaseTopicFromEmail(subject, bodyText);
    const globalIntent = detectIntent(fullText);
    const globalDuration = extractDurationMinutes(fullText);
    const globalAmbiguous = hasAmbiguousDatePhrase(fullText);

    // Quebrar o corpo em sentenças/linhas para detectar múltiplas atividades no mesmo e-mail
    const rawClauses = bodyText
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 8);

    const extracted = [];
    const seenFingerprints = new Set();

    for (const clause of rawClauses) {
      const clauseDates = extractDatesFromClause(clause, safeRef);
      const clauseNorm = normalizeText(clause);
      const clauseHasAction = actionableSignals.some((w) => clauseNorm.includes(w));

      if (clauseDates.length === 0 && !clauseHasAction) continue;
      if (clauseDates.length === 0 && rawClauses.some((c) => extractDatesFromClause(c, safeRef).length > 0)) {
        // Outras sentenças já carregam as datas concretas deste e-mail
        continue;
      }

      const timeInfo = extractTimeInfo(clause);
      const clauseClassif = classifyText(`${subject} ${clause}`, context.categories);
      const role = detectClauseRole(clauseNorm, clauseClassif);
      const intent = detectIntent(clauseNorm) !== "create" ? detectIntent(clauseNorm) : globalIntent;
      const duration = timeInfo.duration || extractDurationMinutes(clause) || globalDuration;

      const datesToBuild = clauseDates.length > 0 ? clauseDates : [{ date: null, ambiguous: true }];

      for (const dObj of datesToBuild) {
        const title = buildClauseTitle(role, baseTopic, clause, subject);
        const fp = `${normalizeText(title)}|${dObj.date || "nodate"}|${role}`;
        if (seenFingerprints.has(fp)) continue;
        seenFingerprints.add(fp);

        // Se for apresentação, manter categoria estudos/trabalhos mas tipo apropriado
        let type = clauseClassif.type;
        if (role === "Apresentação") {
          type = "Compromisso";
        } else if (role === "Prazo de entrega" && baseClassif.classification === "Trabalhos acadêmicos") {
          type = "Trabalho";
        }

        const missingFields = [];
        if (!dObj.date) missingFields.push("data");
        if (!timeInfo.time) missingFields.push("horário");

        const isAmbiguous = Boolean(dObj.ambiguous || timeInfo.ambiguous || globalAmbiguous);
        const isIncomplete = missingFields.length > 0;

        extracted.push({
          title: title.slice(0, 90),
          description: buildActivityDescription({
            clause,
            responsible,
            locationOrLink,
            role,
            subject
          }),
          date: dObj.date,
          startDate: dObj.date ? context.todayISO : null,
          time: timeInfo.time,
          duration: duration || (type === "Prova" ? 90 : type === "Reunião" ? 45 : 60),
          durationInferred: !duration,
          category: clauseClassif.category || baseClassif.category,
          classification: clauseClassif.classification || baseClassif.classification,
          type,
          eventRole: role,
          locationOrLink,
          responsible,
          intent,
          isAmbiguous,
          isIncomplete,
          missingFields,
          ambiguityReason: isAmbiguous
            ? (timeInfo.vagueHint || (dObj.ambiguous ? "Data parcial ou relativa identificada" : "Expressão de data incerta no e-mail"))
            : null,
          urgencyNotes: clause
        });
      }
    }

    // Fallback se nenhuma cláusula individual gerou atividade, mas o assunto+corpo têm sinal claro
    if (extracted.length === 0 && hasActionableWord) {
      const timeInfo = extractTimeInfo(fullText);
      const firstDate = allDates[0] || { date: null, ambiguous: true };
      const missingFields = [];
      if (!firstDate.date) missingFields.push("data");
      if (!timeInfo.time) missingFields.push("horário");

      extracted.push({
        title: cleanTitleCase(subject || baseTopic).slice(0, 90),
        description: buildActivityDescription({
          clause: email.snippet || bodyText.slice(0, 220),
          responsible,
          locationOrLink,
          role: baseClassif.type,
          subject
        }),
        date: firstDate.date,
        startDate: firstDate.date ? context.todayISO : null,
        time: timeInfo.time,
        duration: timeInfo.duration || globalDuration || 60,
        durationInferred: !(timeInfo.duration || globalDuration),
        category: baseClassif.category,
        classification: baseClassif.classification,
        type: baseClassif.type,
        eventRole: baseClassif.type,
        locationOrLink,
        responsible,
        intent: globalIntent,
        isAmbiguous: Boolean(firstDate.ambiguous || timeInfo.ambiguous || globalAmbiguous),
        isIncomplete: missingFields.length > 0,
        missingFields,
        ambiguityReason: missingFields.length > 0 ? "Faltam informações completas no e-mail." : null,
        urgencyNotes: bodyText.slice(0, 300)
      });
    }

    return {
      isRelevant: extracted.length > 0,
      ignoreReason: extracted.length === 0 ? "E-mail sem informações suficientes para criar tarefa." : null,
      activities: extracted,
      engine: "local-nlp"
    };
  }

  function buildActivityDescription({ clause, responsible, locationOrLink, role, subject }) {
    const parts = [];
    if (role) parts.push(`[${role}]`);
    if (responsible) parts.push(`Origem: ${responsible}.`);
    if (locationOrLink) parts.push(`Local/Link: ${locationOrLink}.`);
    const cleanClause = String(clause || "").replace(/\s+/g, " ").trim();
    if (cleanClause) {
      parts.push(cleanClause.slice(0, 180));
    } else if (subject) {
      parts.push(subject);
    }
    return parts.join(" ").slice(0, 300);
  }

  /* ==================== 7. MOTOR GEMINI API (REAL LLM) ==================== */

  function buildGeminiPrompt(email, context) {
    const cats = Object.values(context.categories || {})
      .map((c) => `${c.id} (${c.label})`)
      .join(", ");

    const pendingSummary = (context.existingTasks || [])
      .filter((t) => !t.completed)
      .slice(0, 25)
      .map((t) => `- [${t.id}] "${t.title}" | data: ${t.date} | prio: ${t.priority} | tipo: ${t.type}`)
      .join("\n");

    return `Você é a IA do Organiza+, um assistente pessoal inteligente de organização.
Analise o e-mail abaixo e extraia SOMENTE informações explicitamente presentes ou diretamente dedutíveis com segurança.

REGRAS CRÍTICAS:
1. NUNCA invente data, horário, local ou link que não esteja no e-mail. Se não houver horário explícito, retorne null em "time" e inclua "horário" em "missingFields". Se não houver data, retorne null em "date" e inclua "data" em "missingFields".
2. NUNCA confunda a data de envio do e-mail (${email.sentAt || "desconhecida"}) com a data da atividade ou prazo. Use a data de envio apenas como referência para expressões relativas ("amanhã", "dia 18").
3. Se o e-mail contiver MAIS DE UMA atividade ou prazo (ex.: entrega em uma data e apresentação em outra), retorne objetos separados no array "activities".
4. Se for propaganda, spam, newsletter, cupom, aviso automático de login/código ou não contiver nenhuma atividade/compromisso/comunicado acionável, retorne "isRelevant": false.
5. Se o e-mail indicar ALTERAÇÃO ou CANCELAMENTO de um compromisso existente na agenda, defina "intent": "update" ou "cancel".

DATA ATUAL DO USUÁRIO: ${context.todayISO}
CATEGORIAS DISPONÍVEIS NO ORGANIZA+: ${cats}
CLASSIFICAÇÕES PERMITIDAS: ${EMAIL_CLASSIFICATIONS.join(", ")}
TIPOS PERMITIDOS NO CALENDÁRIO: Tarefa, Trabalho, Prova, Projeto, Estudo, Compromisso, Reunião, Evento, Comunicado

TAREFAS ATUAIS NA AGENDA (para contexto de prioridade e detecção de atualização/duplicata):
${pendingSummary || "(Agenda vazia)"}

E-MAIL RECEBIDO:
De: ${email.fromName || ""} <${email.fromEmail || email.from || ""}>
Data de envio: ${email.sentAt || "Não informada"}
Assunto: ${email.subject || "(Sem assunto)"}
Corpo:
${String(email.bodyText || email.snippet || "").slice(0, 6000)}

Retorne APENAS JSON válido seguindo exatamente este formato:
{
  "isRelevant": boolean,
  "ignoreReason": string | null,
  "activities": [
    {
      "title": string,
      "description": string,
      "date": "YYYY-MM-DD" | null,
      "time": "HH:MM" | null,
      "durationMinutes": number | null,
      "categoryId": string,
      "classification": string,
      "type": string,
      "eventRole": string,
      "locationOrLink": string | null,
      "responsible": string | null,
      "intent": "create" | "update" | "cancel",
      "isAmbiguous": boolean,
      "ambiguityReason": string | null,
      "missingFields": string[],
      "urgencyNotes": string | null
    }
  ]
}`;
  }

  async function callGeminiAnalyzer(email, context) {
    const apiKey = context.aiConfig?.geminiApiKey?.trim();
    const backendUrl = context.aiConfig?.backendUrl?.trim();
    const prompt = buildGeminiPrompt(email, context);

    // Opção A: Via Backend Proxy (produção)
    if (backendUrl && context.aiConfig?.useBackendAI) {
      const resp = await fetch(`${backendUrl.replace(/\/$/, "")}/api/ai/analyze-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, emailMeta: { messageId: email.messageId, subject: email.subject } })
      });
      if (!resp.ok) throw new Error(`Backend AI HTTP ${resp.status}`);
      return await resp.json();
    }

    // Opção B: Direto pela API oficial do Google Gemini
    if (!apiKey) return null;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json"
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`Gemini API HTTP ${response.status}: ${errText.slice(0, 140)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error("Resposta vazia da Gemini API.");

    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned);
  }

  /* ==================== 8. NORMALIZAÇÃO & ORQUESTRAÇÃO PRINCIPAL ==================== */

  function normalizeAndEnrichActivities(rawResult, email, context, engineName) {
    if (!rawResult || !rawResult.isRelevant || !Array.isArray(rawResult.activities) || rawResult.activities.length === 0) {
      return {
        isRelevant: false,
        ignoreReason: rawResult?.ignoreReason || "E-mail sem compromissos ou tarefas identificáveis.",
        activities: [],
        engine: engineName
      };
    }

    const validTypes = new Set(["Tarefa", "Trabalho", "Prova", "Projeto", "Estudo", "Compromisso", "Reunião", "Evento", "Comunicado"]);
    const categories = context.categories || {};

    const enriched = rawResult.activities.map((item, idx) => {
      const validDate = item.date && parseISODate(item.date) ? item.date : null;
      const validTime = item.time && /^\d{2}:\d{2}$/.test(item.time) ? item.time : null;
      const missingFields = Array.isArray(item.missingFields) ? [...item.missingFields] : [];
      if (!validDate && !missingFields.includes("data")) missingFields.push("data");
      if (!validTime && !missingFields.includes("horário")) missingFields.push("horário");

      const category = categories[item.categoryId || item.category]
        ? (item.categoryId || item.category)
        : classifyText(`${item.title} ${item.classification || ""}`, categories).category;

      const classification = EMAIL_CLASSIFICATIONS.includes(item.classification)
        ? item.classification
        : classifyText(`${item.title} ${item.description || ""}`, categories).classification;

      const type = validTypes.has(item.type) ? item.type : "Tarefa";
      const duration = Math.max(10, Math.min(480, Number(item.durationMinutes || item.duration) || (type === "Prova" ? 90 : 60)));

      const baseActivity = {
        suggestionId: `gsug_${email.messageId || Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        messageId: email.messageId,
        threadId: email.threadId || null,
        title: String(item.title || email.subject || "Atividade do Gmail").trim().slice(0, 90),
        description: String(item.description || "").trim().slice(0, 300),
        date: validDate,
        startDate: validDate ? context.todayISO : null,
        time: validTime,
        duration,
        category,
        classification,
        type,
        eventRole: item.eventRole || type,
        locationOrLink: item.locationOrLink || null,
        responsible: item.responsible || email.fromName || email.fromEmail || null,
        intent: ["create", "update", "cancel"].includes(item.intent) ? item.intent : "create",
        isAmbiguous: Boolean(item.isAmbiguous),
        ambiguityReason: item.ambiguityReason || null,
        missingFields,
        isIncomplete: missingFields.length > 0,
        urgencyNotes: item.urgencyNotes || null,
        engine: engineName,
        emailOrigin: {
          messageId: email.messageId,
          threadId: email.threadId || null,
          subject: email.subject || "(Sem assunto)",
          from: email.from || email.fromEmail || "",
          fromName: email.fromName || "",
          fromEmail: email.fromEmail || "",
          sentAt: email.sentAt || null,
          snippet: String(email.snippet || email.bodyText || "").replace(/\s+/g, " ").trim().slice(0, 260),
          gmailUrl: email.messageId ? `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(email.messageId)}` : null
        }
      };

      const prioInfo = computeSmartEmailPriority(baseActivity, context.existingTasks, context.todayISO);
      baseActivity.priority = prioInfo.priority;
      baseActivity.priorityReason = prioInfo.priorityReason;

      const match = detectExistingMatch(baseActivity, context.existingTasks);
      if (match) {
        baseActivity.matchedTask = {
          id: match.task.id,
          title: match.task.title,
          date: match.task.date,
          time: match.task.time,
          source: match.task.source || "manual",
          reason: match.reason
        };
        if (baseActivity.intent === "create") {
          baseActivity.possibleDuplicate = true;
        }
      } else {
        baseActivity.possibleDuplicate = false;
      }

      // Compromissos incompletos, ambíguos, duplicados ou alterações/cancelamentos SEMPRE exigem confirmação
      baseActivity.requiresConfirmation = Boolean(
        baseActivity.isIncomplete ||
        baseActivity.isAmbiguous ||
        baseActivity.possibleDuplicate ||
        baseActivity.intent !== "create"
      );

      return baseActivity;
    });

    return {
      isRelevant: true,
      ignoreReason: null,
      activities: enriched,
      engine: engineName
    };
  }

  async function interpretEmailWithAI(email, context) {
    const noiseCheck = prefilterNoiseEmail(email);
    if (noiseCheck.isNoise) {
      return {
        isRelevant: false,
        ignoreReason: noiseCheck.reason,
        activities: [],
        engine: "noise-filter"
      };
    }

    const hasGemini = Boolean(context?.aiConfig?.geminiApiKey?.trim() || (context?.aiConfig?.backendUrl && context?.aiConfig?.useBackendAI));

    if (hasGemini) {
      try {
        const geminiRaw = await callGeminiAnalyzer(email, context);
        if (geminiRaw) {
          return normalizeAndEnrichActivities(geminiRaw, email, context, "gemini-ai");
        }
      } catch (err) {
        console.warn("[Organiza+ Gmail AI] Falha na Gemini API, utilizando motor NLP local:", err);
        const localFallback = extractActivitiesLocally(email, context);
        const normalized = normalizeAndEnrichActivities(localFallback, email, context, "local-nlp-fallback");
        normalized.aiWarning = `Gemini indisponível (${err.message}). Análise realizada pelo motor inteligente local.`;
        return normalized;
      }
    }

    const localResult = extractActivitiesLocally(email, context);
    return normalizeAndEnrichActivities(localResult, email, context, "local-nlp");
  }

  global.OrganizaGmailAI = {
    EMAIL_CLASSIFICATIONS,
    interpretEmailWithAI,
    computeSmartEmailPriority,
    prefilterNoiseEmail,
    extractDatesFromClause,
    extractTimeInfo,
    classifyText
  };
})(window);
