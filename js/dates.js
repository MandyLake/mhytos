/* Mhytos — calendário de datas importantes para marketing (Brasil)
   Datas fixas + datas móveis calculadas por ano (Carnaval, Páscoa, Dia das Mães, Black Friday…).
   Algumas datas comemorativas variam conforme a fonte: confira antes de lançar campanhas. */
window.MhytosDates = (() => {
  'use strict';

  const CATS = {
    feriado:     { name: 'Feriados',    color: '#ef4135' },
    comercial:   { name: 'Comerciais',  color: '#f5c01d' },
    profissao:   { name: 'Profissões',  color: '#5d8ff0' },
    gastronomia: { name: 'Gastronomia', color: '#ff8a4b' },
    cultura:     { name: 'Cultura',     color: '#a58cf2' },
  };
  const ORDER = Object.keys(CATS);

  // [MM-DD, nome, categoria, ícone]
  const FIXED = [
    ['01-01', 'Confraternização Universal', 'feriado', '🎆'],
    ['01-20', 'Dia do Farmacêutico', 'profissao', '💊'],
    ['01-30', 'Dia da Saudade', 'cultura', '💌'],
    ['02-01', 'Dia do Publicitário', 'profissao', '📣'],
    ['02-02', 'Dia de Iemanjá', 'cultura', '🌊'],
    ['03-08', 'Dia Internacional da Mulher', 'cultura', '💜'],
    ['03-14', 'Dia Nacional da Poesia', 'cultura', '✒️'],
    ['03-15', 'Dia do Consumidor', 'comercial', '🛍️'],
    ['03-20', 'Dia Internacional da Felicidade', 'cultura', '😊'],
    ['03-22', 'Dia Mundial da Água', 'cultura', '💧'],
    ['03-27', 'Dia do Circo', 'cultura', '🎪'],
    ['04-01', 'Dia da Mentira', 'cultura', '🤥'],
    ['04-07', 'Dia do Jornalista', 'profissao', '📰'],
    ['04-13', 'Dia do Beijo', 'cultura', '💋'],
    ['04-18', 'Dia do Livro Infantil', 'cultura', '📚'],
    ['04-19', 'Dia dos Povos Indígenas', 'cultura', '🪶'],
    ['04-21', 'Tiradentes', 'feriado', '🇧🇷'],
    ['04-22', 'Dia da Terra', 'cultura', '🌎'],
    ['04-23', 'Dia Mundial do Livro', 'cultura', '📖'],
    ['05-01', 'Dia do Trabalhador', 'feriado', '🛠️'],
    ['05-04', 'Star Wars Day', 'cultura', '✨'],
    ['05-08', 'Dia do Profissional de Marketing', 'profissao', '📈'],
    ['05-12', 'Dia da Enfermagem', 'profissao', '🩺'],
    ['05-24', 'Dia Nacional do Café', 'gastronomia', '☕'],
    ['05-25', 'Dia do Orgulho Nerd', 'cultura', '🤓'],
    ['05-28', 'Dia do Hambúrguer', 'gastronomia', '🍔'],
    ['06-05', 'Dia Mundial do Meio Ambiente', 'cultura', '🌱'],
    ['06-06', 'Dia da Logística', 'profissao', '📦'],
    ['06-12', 'Dia dos Namorados', 'comercial', '❤️'],
    ['06-19', 'Dia do Cinema Brasileiro', 'cultura', '🎬'],
    ['06-24', 'São João', 'cultura', '🌽'],
    ['06-28', 'Dia do Orgulho LGBTQIA+', 'cultura', '🏳️‍🌈'],
    ['07-07', 'Dia Mundial do Chocolate', 'gastronomia', '🍫'],
    ['07-10', 'Dia da Pizza', 'gastronomia', '🍕'],
    ['07-13', 'Dia Mundial do Rock', 'cultura', '🎸'],
    ['07-20', 'Dia do Amigo', 'cultura', '🤝'],
    ['07-25', 'Dia do Motorista', 'profissao', '🚚'],
    ['07-26', 'Dia dos Avós', 'comercial', '👵'],
    ['07-28', 'Dia do Agricultor', 'profissao', '🌾'],
    ['08-11', 'Dia do Estudante', 'cultura', '🎓'],
    ['08-19', 'Dia Mundial da Fotografia', 'cultura', '📷'],
    ['08-22', 'Dia do Folclore', 'cultura', '🎭'],
    ['08-27', 'Dia do Psicólogo', 'profissao', '🧠'],
    ['09-01', 'Dia do Profissional de Educação Física', 'profissao', '🏋️'],
    ['09-07', 'Independência do Brasil', 'feriado', '🇧🇷'],
    ['09-15', 'Dia do Cliente', 'comercial', '🤩'],
    ['09-21', 'Dia da Árvore', 'cultura', '🌳'],
    ['09-23', 'Dia do Sorvete', 'gastronomia', '🍦'],
    ['09-30', 'Dia da Secretária', 'profissao', '🗂️'],
    ['10-01', 'Dia do Vendedor', 'profissao', '🤑'],
    ['10-01', 'Dia Internacional do Café', 'gastronomia', '☕'],
    ['10-04', 'Dia dos Animais', 'cultura', '🐾'],
    ['10-05', 'Dia da Micro e Pequena Empresa', 'comercial', '🏪'],
    ['10-12', 'Nossa Senhora Aparecida', 'feriado', '🙏'],
    ['10-12', 'Dia das Crianças', 'comercial', '🧸'],
    ['10-15', 'Dia do Professor', 'profissao', '🍎'],
    ['10-16', 'Dia Mundial do Pão', 'gastronomia', '🥖'],
    ['10-18', 'Dia do Médico', 'profissao', '🩺'],
    ['10-25', 'Dia do Dentista', 'profissao', '🦷'],
    ['10-29', 'Dia Nacional do Livro', 'cultura', '📚'],
    ['10-31', 'Halloween', 'cultura', '🎃'],
    ['11-02', 'Finados', 'feriado', '🕯️'],
    ['11-05', 'Dia do Designer', 'profissao', '🎨'],
    ['11-15', 'Proclamação da República', 'feriado', '🇧🇷'],
    ['11-19', 'Dia da Mulher Empreendedora', 'comercial', '👩‍💼'],
    ['11-20', 'Dia da Consciência Negra', 'feriado', '✊🏾'],
    ['12-04', 'Dia Mundial da Propaganda', 'profissao', '📺'],
    ['12-24', 'Véspera de Natal', 'comercial', '🎁'],
    ['12-25', 'Natal', 'feriado', '🎄'],
    ['12-31', 'Réveillon', 'comercial', '🥂'],
  ];

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  // Domingo de Páscoa (algoritmo gregoriano anônimo)
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }

  // n-ésimo dia da semana (0 = domingo) de um mês (0 = janeiro)
  function nthWeekday(y, month, weekday, n) {
    const first = new Date(y, month, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    return new Date(y, month, 1 + offset + 7 * (n - 1));
  }

  const cache = {};
  function forYear(y) {
    if (cache[y]) return cache[y];
    const list = FIXED.map(([md, name, cat, icon]) => ({ date: `${y}-${md}`, name, cat, icon }));
    const add = (d, name, cat, icon) => list.push({ date: iso(d), name, cat, icon });

    const e = easter(y);
    add(plus(e, -47), 'Carnaval', 'feriado', '🎉');
    add(plus(e, -2), 'Sexta-feira Santa', 'feriado', '🕊️');
    add(e, 'Páscoa', 'comercial', '🐰');
    add(plus(e, 60), 'Corpus Christi', 'feriado', '⛪');
    add(nthWeekday(y, 4, 0, 2), 'Dia das Mães', 'comercial', '💐');
    add(nthWeekday(y, 7, 0, 2), 'Dia dos Pais', 'comercial', '👔');
    add(nthWeekday(y, 7, 5, 1), 'Dia Internacional da Cerveja', 'gastronomia', '🍺');
    add(new Date(y, 0, 256), 'Dia do Programador', 'profissao', '💻');
    const blackFriday = plus(nthWeekday(y, 10, 4, 4), 1);
    add(blackFriday, 'Black Friday', 'comercial', '🏷️');
    add(plus(blackFriday, 3), 'Cyber Monday', 'comercial', '🖱️');

    list.sort((a, b) => a.date.localeCompare(b.date) || ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
    cache[y] = list;
    return list;
  }

  /** Datas entre dois ISO (inclusive). */
  function between(fromISO, toISO) {
    const y1 = +fromISO.slice(0, 4), y2 = +toISO.slice(0, 4);
    const out = [];
    for (let y = y1; y <= y2; y++) {
      forYear(y).forEach((d) => { if (d.date >= fromISO && d.date <= toISO) out.push(d); });
    }
    return out;
  }

  return { CATS, between };
})();
