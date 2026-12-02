'use strict';

/**
 * Sample page /pages/produtos/racao-premium, exactly as an editor would see it in Google Docs:
 *
 *   [hero (dark, full) table]
 *   ---------------------------------  (horizontal rule = new region)
 *   H1 Racao Premium 15kg
 *   text paragraph
 *   list of benefits
 *   [cards (3-colunas) table]
 *   [fragment -> cta-whatsapp table]
 *   [metadata table]
 */

const {
  t, img, h1, h2, p, li, hr, cell, table, kvTable, doc, resetImages,
} = require('./docs-builder');

resetImages();

const hero = table([
  [cell('hero (dark, full)'), cell(''), cell('')],
  [
    cell(img('https://lh3.googleusercontent.com/hero-racao', 'Cao adulto comendo racao')),
    cell(
      p([t('Nutricao completa para cada fase', { bold: true })]),
      p('Formulas desenvolvidas com veterinarios.')
    ),
    cell(p([t('Fale conosco', { link: 'https://docs.google.com/document/d/1CONTATO_ID/edit' })])),
  ],
]);

const cards = table([
  [cell('cards (3-colunas)'), cell(''), cell('')],
  [
    cell(img('https://lh3.googleusercontent.com/card-filhote', 'Racao para filhotes')),
    cell(p([t('Filhotes', { bold: true })]), p('Alta densidade energetica.')),
    cell(p([t('Ver linha', { link: 'https://docs.google.com/document/d/1FILHOTES_ID/edit' })])),
  ],
  [
    cell(img('https://lh3.googleusercontent.com/card-adulto', 'Racao para adultos')),
    cell(p([t('Adultos', { bold: true })]), p('Manutencao de peso ideal.')),
    cell(p([t('Ver linha', { link: 'https://docs.google.com/document/d/1ADULTOS_ID/edit' })])),
  ],
  [
    cell(img('https://lh3.googleusercontent.com/card-senior', 'Racao senior')),
    cell(p([t('Senior', { bold: true })]), p('Suporte articular.')),
    cell(p([t('Ver linha', { link: 'https://docs.google.com/document/d/1SENIOR_ID/edit' })])),
  ],
]);

const fragment = table([
  [cell('fragment')],
  [cell(p([t('cta-whatsapp', { link: 'https://docs.google.com/document/d/1CTA_WHATS_ID/edit' })]))],
]);

const metadata = kvTable('metadata', [
  ['title', 'Racao Premium 15kg'],
  ['description', 'Racao super premium para caes adultos, 15kg, com entrega em Agudos e regiao.'],
  ['template', 'product'],
  ['tags', 'racao, caes, premium'],
  ['published', '2026-09-14'],
  ['noindex', 'false'],
]);

module.exports = doc('1RACAO_PREMIUM_ID', 'racao-premium', [
  hero,
  hr(),
  h1('Racao Premium 15kg'),
  p([
    t('A linha '),
    t('Premium', { bold: true }),
    t(' entrega proteina de alta digestibilidade e foi formulada para caes adultos de porte medio.'),
  ]),
  h2('Beneficios'),
  li('Pelagem mais brilhante em 30 dias'),
  li('Menor volume de fezes'),
  li('Sem corantes artificiais'),
  cards,
  fragment,
  metadata,
]);
