const test = require('node:test');
const assert = require('node:assert/strict');
const { core, miniConfig } = require('./helpers');

test('normalize unifies apostrophes, quotes, ellipsis, case, spaces, punctuation', () => {
  assert.equal(core.normalize('L’armée'), core.normalize("l'armée"));
  assert.equal(core.normalize('“Coeur”'), core.normalize('«  coeur  »'));
  assert.equal(core.normalize('... Jouer sur un layout.'), core.normalize('…jouer   sur un LAYOUT'));
  assert.equal(core.normalize('Pas de soucis !'), core.normalize('Pas de soucis !'));
  assert.equal(core.normalize('Question ?'), core.normalize('question'));
  assert.equal(core.normalize('  ...Vous en profitez  '), 'vous en profitez');
});

test('matcher: exact normalized then loose (accents/punctuation) fallback', () => {
  const m = core.makeMatcher(['Réponse un', 'Réponse deux']);
  assert.equal(m('réponse UN.'), 0);
  assert.equal(m('Reponse deux'), 1);
  assert.equal(m('Réponse trois'), -1);
});

test('matchTable reports unmatched columns, unknown answers (with count) and missing questions', () => {
  const cfg = miniConfig();
  const table = {
    headers: ['Horodateur', 'question l\'une', 'Colonne en trop'],
    rows: [
      ['2026/11/01 10:00:00 UTC+1', 'Réponse un', 'x'],
      ['2026/11/02 10:00:00 UTC+1', 'Inconnue', 'y'],
      ['2026/11/03 10:00:00 UTC+1', 'inconnue.', 'z'],
      ['2026/11/04 10:00:00 UTC+1', '', 'z']
    ]
  };
  const r = core.matchTable(cfg, table);
  assert.deepEqual(r.unmatchedColumns, ['Colonne en trop']);
  assert.deepEqual(r.missingQuestions, ['q2', 'q3']);
  assert.equal(r.unmatchedValues.length, 1);
  assert.equal(r.unmatchedValues[0].count, 2);
  assert.equal(r.respondents[0].answers.q1, 0);
  assert.equal(r.respondents[1].answers.q1, null);
  assert.equal(r.respondents[3].unanswered, 3);
  const msgs = r.warnings.map((w) => w.message).join('\n');
  assert.match(msgs, /Colonne non reconnue/);
  assert.match(msgs, /Réponse non reconnue à la question 1 \(2 fois\)/);
  assert.match(msgs, /Question 2 absente du fichier/);
});

test('identifier column: names used when configured, fallback to "Répondant N"', () => {
  const cfg = miniConfig();
  const table = { headers: ['Horodateur', 'Pseudo', 'Question l’une ?'], rows: [['', 'Grimgor', 'Oui'], ['', '', 'Oui']] };
  let r = core.matchTable(cfg, table);
  assert.equal(r.respondents[0].name, 'Répondant 1');
  assert.ok(r.unmatchedColumns.includes('Pseudo'));
  cfg.colonne_identifiant = 'pseudo';
  r = core.matchTable(cfg, table);
  assert.equal(r.respondents[0].name, 'Grimgor');
  assert.equal(r.respondents[1].name, 'Répondant 2');
  assert.ok(!r.unmatchedColumns.includes('Pseudo'));
  cfg.colonne_identifiant = 'Nom';
  r = core.matchTable(cfg, table);
  assert.ok(r.warnings.some((w) => /Colonne d’identifiant « Nom » introuvable/.test(w.message)));
});

test('proposeFromTable lists new questions and answers', () => {
  const cfg = miniConfig();
  const table = { headers: ['Horodateur', 'Question l’une ?', 'Nouvelle question'], rows: [['', 'Autre', 'A'], ['', 'Autre', 'B'], ['', 'Réponse un', 'A']] };
  const p = core.proposeFromTable(cfg, table);
  assert.equal(p.newQuestions.length, 1);
  assert.equal(p.newQuestions[0].texte, 'Nouvelle question');
  assert.deepEqual(p.newQuestions[0].reponses.map((r) => [r.texte, r.count]), [['A', 2], ['B', 1]]);
  assert.deepEqual(p.newAnswers.map((a) => [a.qid, a.texte, a.count]), [['q1', 'Autre', 2]]);
});

test('file names are safe and unique', () => {
  const names = core.uniqueFileNames([{ name: 'Jean/Luc: "le" Grand?' }, { name: 'Jean/Luc: "le" Grand?' }, { name: 'CON' }], 'Rapport - ', '.html');
  assert.equal(names[0], 'Rapport - Jean Luc le Grand.html');
  assert.equal(names[1], 'Rapport - Jean Luc le Grand (2).html');
  assert.ok(!/[\\/:*?"<>|]/.test(names.join('')));
});

test('numbered question headers ("1. ", "2) ", "Q3 - ") still match the configured questions', () => {
  assert.equal(core.stripNumbering('12. Pour vous le but du jeu'), 'Pour vous le but du jeu');
  assert.equal(core.stripNumbering('1 chance sur 6'), '1 chance sur 6'); // a number that is part of the text stays
  const cfg = miniConfig();
  const table = {
    headers: ['Horodateur', '1. Question l’une ?', '2) Question « deux »', 'Q3 - Troisième'],
    rows: [['2026/11/01 10:00:00 UTC+1', 'Réponse un', 'Oui', 'X']]
  };
  const r = core.matchTable(cfg, table);
  assert.deepEqual(r.unmatchedColumns, []);
  assert.deepEqual(r.missingQuestions, []);
  assert.deepEqual(r.respondents[0].answers, { q1: 0, q2: 0, q3: 0 });
});

test('a pseudo question added as a question without answers is offered as the identifier column', () => {
  const cfg = miniConfig();
  const pseudo = 'Quel est votre pseudo ? (Que je puisse vous envoyer votre résultat).';
  cfg.questions.unshift({ id: 'q33', texte: pseudo, reponses: [] });
  const v = core.validateConfig(cfg).map((x) => x.message).join('\n');
  assert.match(v, /question du nom ou du pseudo/);
  const table = { headers: ['Horodateur', pseudo, 'Question l’une ?'], rows: [['2026/11/01 10:00:00 UTC+1', 'Thorgal', 'Réponse un']] };
  const r = core.matchTable(cfg, table);
  assert.deepEqual(r.identifierColumns, [pseudo]);
  // once set as identifier column, the pseudo becomes the player's name
  cfg.questions.shift();
  cfg.colonne_identifiant = pseudo;
  const r2 = core.matchTable(cfg, table);
  assert.equal(r2.respondents[0].name, 'Thorgal');
  assert.equal(r2.warnings.filter((w) => w.kind === 'identifiant').length, 0);
});

test('Google Forms quiz-mode columns ("[Score]", "[Commentaires]", "Score total") are ignored quietly', () => {
  for (const h of ['Score total', 'Total score', '1. Question l’une ? [Score]', 'Pseudo [Commentaires]', 'Q [Feedback]']) assert.ok(core.isQuizColumn(h), h);
  for (const h of ['Question l’une ?', 'Quel est votre score préféré ?', 'Pseudo']) assert.ok(!core.isQuizColumn(h), h);
  const cfg = miniConfig();
  const pseudo = 'Quel est votre pseudo ?';
  cfg.colonne_identifiant = pseudo;
  const headers = ['Horodateur', 'Score total', pseudo, pseudo + ' [Score]', pseudo + ' [Commentaires]',
    '1. Question l’une ?', '1. Question l’une ? [Score]', '1. Question l’une ? [Commentaires]'];
  const r = core.matchTable(cfg, { headers, rows: [['2026/11/04 9:35:32 PM UTC+1', '0.00 / 0', 'Thorgal', '', '', 'Réponse un', '-- / 0', '']] });
  assert.equal(r.quizColumns.length, 5);
  assert.deepEqual(r.unmatchedColumns, []);
  assert.deepEqual(r.identifierColumns, []); // no "use as identifier" button on "pseudo [Score]"
  assert.equal(r.respondents[0].name, 'Thorgal');
  assert.equal(r.respondents[0].answers.q1, 0);
  assert.deepEqual(r.warnings.filter((w) => w.level !== 'info' && w.kind !== 'question').map((w) => w.message), []);
  assert.equal(r.warnings.filter((w) => w.kind === 'quiz').length, 1);
  assert.deepEqual(core.proposeFromTable(cfg, { headers, rows: [] }).newQuestions, []);
});
