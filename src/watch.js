'use strict';

const { createDriveStore } = require('./drive-store');

/**
 * Continuous publishing by polling.
 *
 * Why not webhooks: Drive push notifications need a public HTTPS URL, channel
 * renewal every 7 days and duplicate-delivery handling. For a content site a
 * 60 s poll gives almost the same perceived latency without any of that. If
 * seconds ever become a requirement, `runOnce` is already the webhook handler.
 * An unchanged cycle costs one files.list per folder; builds run only on change.
 */

const { build } = require('./pipeline');
const { writeFiles, writeState, readState } = require('./output-fs');
const { formatReport } = require('./report');
const { cliTranslator, describeError } = require('./cli');

function createWatcher({
  drive,
  rootFolderId,
  outDir,
  publisher = null,
  intervalMs = 60_000,
  images = {},
  log = console.log,
  now = () => new Date(),
  t = cliTranslator({ env: {} }),
}) {
  let running = false;
  let timer = null;
  let consecutiveErrors = 0;

  async function runOnce() {
    if (running) {
      log(t('cli.watch.skipping'));
      return { skipped: true };
    }
    running = true;

    try {
      const previousState = await readState(outDir);
      const { files, report, state } = await build({ store: createDriveStore({ drive: drive, rootFolderId: rootFolderId }), previousState, images });

      const rebuilt = report.pages.length;
      if (rebuilt === 0 && !report.full) {
        consecutiveErrors = 0;
        return { changed: false, report };
      }

      await writeFiles(files, outDir);
      await writeState(state, outDir);
      log(`[${now().toISOString()}] ${formatReport(report)}`);

      let publish = null;
      if (publisher) {
        publish = await publisher.publish();
        log(
          publish.published
            ? t('cli.publish.published', { branch: publish.branch })
            : t('cli.publish.notPublished', { reason: publish.reason })
        );
      }

      consecutiveErrors = 0;
      return { changed: true, report, publish };
    } catch (err) {
      consecutiveErrors += 1;
      // A network error must not kill the watcher; it retries next cycle.
      log(t('cli.watch.cycleError', { count: consecutiveErrors, error: describeError(err, t) }));
      return { error: err };
    } finally {
      running = false;
    }
  }

  /** Simple backoff: after 3 consecutive errors, cycles are spaced out. */
  function nextInterval() {
    if (consecutiveErrors >= 3) return Math.min(intervalMs * 2 ** (consecutiveErrors - 2), 15 * 60_000);
    return intervalMs;
  }

  function start() {
    if (timer) return;
    const loop = async () => {
      await runOnce();
      timer = setTimeout(loop, nextInterval());
      if (timer.unref) timer.unref();
    };
    loop();
  }

  function stop() {
    if (timer) clearTimeout(timer);
    timer = null;
  }

  return { runOnce, start, stop, get errors() { return consecutiveErrors; } };
}

module.exports = { createWatcher };
