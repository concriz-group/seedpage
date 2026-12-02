'use strict';

/**
 * Putting a site online on Cloudflare Pages, from the person's own Cloudflare account: a project
 * for the site (made once, under a free name), its address written as the site's address, a build
 * with that address, the free plan's limits checked, and the build sent (only what changed).
 */

const { firstFree } = require('./put-online');

// Cloudflare Pages, free plan
const LIMITS = { files: 20000, fileBytes: 25 * 1024 * 1024, headerRules: 100, headerLine: 2000 };
// a project name is at most 58 characters (its address is <name>.pages.dev)
const NAME_MAX = 58;

const refusal = (code, details) => Object.assign(new Error(code), { code, details });
// a limit passed: what the publish reports (a progress or error text, not an editor warning)
const passed = (code, params) => ({ code, ...params });
const sizeOf = (content) => (Buffer.isBuffer(content) ? content.length : Buffer.byteLength(String(content)));

/** pagesLimits(files) -> { problems, warnings }: problems stop the publish, warnings are said */
function pagesLimits(files) {
  const problems = [];
  const warnings = [];
  if (files.length > LIMITS.files) problems.push(passed('cloudflare_too_many_files', { count: files.length, max: LIMITS.files }));
  for (const f of files) if (sizeOf(f.content) > LIMITS.fileBytes) problems.push(passed('cloudflare_file_too_big', { path: f.path, max: '25 MiB' }));
  const headers = files.find((f) => f.path === '/_headers');
  if (headers) {
    const lines = String(headers.content).split('\n');
    // a rule starts at a line with a path; its headers are indented below it
    const rules = lines.filter((l) => l.trim() && !/^\s/.test(l) && !l.startsWith('#')).length;
    if (rules > LIMITS.headerRules) warnings.push(passed('cloudflare_headers_rules', { count: rules, max: LIMITS.headerRules }));
    if (lines.some((l) => l.length > LIMITS.headerLine)) warnings.push(passed('cloudflare_headers_line', { max: LIMITS.headerLine }));
  }
  return { problems, warnings };
}

/**
 * putOnCloudflare({ site: { root, name, cloudflare? }, cloudflare, account, setAddress(url), buildSite(root) -> files, say })
 *   -> { project, account, url }
 * site.cloudflare ({ project, account }) is the project of an earlier publish, reused in its own account.
 */
async function putOnCloudflare({ site, cloudflare, account, setAddress, buildSite, say = () => {} }) {
  let project = site.cloudflare?.project;
  const where = site.cloudflare?.account || account;
  let info;
  if (project) {
    info = await cloudflare.project(where, project);
    // deleted on Cloudflare by hand: made again under the same name, said so
    if (!info) {
      say('cloudflareProjectAgain', { project });
      info = await cloudflare.createProject(where, project);
    }
  } else {
    project = await firstFree(site.name, async (name) => Boolean(await cloudflare.project(where, name)), NAME_MAX);
    say('cloudflareProject', { project });
    info = await cloudflare.createProject(where, project);
  }
  const address = `https://${info.subdomain}`;
  say('settingAddress', { url: `${address}/` });
  await setAddress(address);
  say('building');
  const files = await buildSite(site.root);
  const { problems, warnings } = pagesLimits(files);
  if (problems.length) {
    const { code, ...details } = problems[0];
    throw refusal(code, details);
  }
  for (const { code, ...params } of warnings) say(code, params);
  await cloudflare.deploy({ account: where, project, files, say });
  return { project, account: where, url: `${address}/` };
}

module.exports = { putOnCloudflare, pagesLimits, LIMITS };
