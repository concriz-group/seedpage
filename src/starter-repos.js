'use strict';

/**
 * A repository per starter, written from the product's starters/ (the one source): the site
 * folder SeedPage writes for a starter, at its demo address, and a README. Same naming and
 * layout for every starter; the same contents from one build to the next.
 */

const crypto = require('node:crypto');
const { starterFolder } = require('./files-site');

const PREFIX = 'seedpage-starter-';
const PRODUCT = 'https://github.com/concriz-group/seedpage';

/** starterRepoName('shop') -> 'seedpage-starter-shop' */
const starterRepoName = (name) => `${PREFIX}${name}`;

/** demoAddress(owner, name) -> the repository's GitHub Pages address, without the trailing slash */
const demoAddress = (owner, name) => `https://${owner.toLowerCase()}.github.io/${starterRepoName(name)}`;

/** seededIds(name) -> newId(): component ids derived from the starter and their order, never random */
function seededIds(name) {
  let n = 0;
  return () => crypto.createHash('sha256').update(`${name}:${(n += 1)}`).digest('hex').slice(0, 12);
}

/** starterRepoReadme(pkg, { owner }) -> the repository's README.md */
function starterRepoReadme(pkg, { owner }) {
  const { name, title, kind, description } = pkg.manifest;
  const demo = `${demoAddress(owner, name)}/`;
  const credits = Object.entries(pkg.manifest.images || {}).map(([file, image]) => `- \`${file}\`: ${image.credit} (${image.source})`);
  return [
    `# ${title}: a SeedPage starter`,
    '',
    `${kind ? `**${kind}.** ` : ''}${description || ''}`,
    '',
    `Live demo: ${demo}`,
    '',
    `A site made with [SeedPage](${PRODUCT}), as SeedPage writes a site kept on GitHub:`,
    '',
    '- `conf/`: the site settings, templates and theme;',
    '- `content/`: its pages, header and footer, data and images;',
    '- `docs/`: the published demo (written by the build, not edited by hand).',
    '',
    `To make your own site from it, start SeedPage and choose **${title}** in the list of starters;`,
    'SeedPage copies it into your Google Drive, your GitHub or a folder of your computer.',
    '',
    `This repository is generated from \`starters/${name}/\` in [SeedPage](${PRODUCT}); changes go there.`,
    ...(credits.length ? ['', '## Photos', '', ...credits] : []),
    '',
  ].join('\n');
}

/** starterRepoFiles(pkg, { owner, images }) -> { path: content } of the repository, without its demo */
function starterRepoFiles(pkg, { owner, images = {} }) {
  const { name } = pkg.manifest;
  return {
    ...starterFolder(pkg, { images, domain: demoAddress(owner, name), newId: seededIds(name) }),
    'README.md': starterRepoReadme(pkg, { owner }),
  };
}

module.exports = { starterRepoName, demoAddress, seededIds, starterRepoReadme, starterRepoFiles, PREFIX };
