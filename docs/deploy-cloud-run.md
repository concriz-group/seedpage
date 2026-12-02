# Deploying the build service on Cloud Run

A manual procedure: every step changes a Google Cloud project or a GitHub account, so run
it deliberately, in the right project (`gdrive-cms-dev` for development), and confirm each
step.

## 1. Identities and secrets

1. **Run identity**: the service runs as the builder service account. It keeps its
   read-only Drive scopes and gets:
   - `roles/secretmanager.secretAccessor` on the deploy token secret only;
   - `roles/storage.objectAdmin` on the history bucket only.
2. **Deploy token**: create a fine-grained GitHub token limited to the site repositories,
   with **Contents: read and write** and nothing else. Store it in Secret Manager as
   `cms-deploy-token` and rotate it every 90 days.
3. **OAuth client** for the extension: Google Cloud console → APIs & Services →
   Credentials → "Web application".
   - Authorized redirect URI: `https://<extension-id>.chromiumapp.org/`.
   - Consent screen: testing mode, with the editors as test users, or internal for a
     Workspace domain.
   - Scopes: `openid`, `email`, `drive.metadata.readonly`.

## 2. History bucket

`gcloud storage buckets create gs://<project>-cms-history --location=<region> --uniform-bucket-level-access`,
with a lifecycle rule that deletes objects older than 90 days.

## 3. Deploy

```bash
gcloud run deploy cms-build \
  --source . \
  --set-build-env-vars GOOGLE_ENTRYPOINT="npm run serve" \
  --region <region> \
  --service-account <builder-sa>@<project>.iam.gserviceaccount.com \
  --max-instances 1 \
  --concurrency 20 \
  --timeout 900 \
  --set-env-vars SEEDPAGE_SITES_FILE=sites.json,SEEDPAGE_OAUTH_CLIENT_ID=<client>,SEEDPAGE_EXTENSION_ID=<id>,SEEDPAGE_HISTORY=gcs,SEEDPAGE_HISTORY_LOCATION=<project>-cms-history \
  --set-secrets SEEDPAGE_DEPLOY_TOKEN=cms-deploy-token:latest \
  --allow-unauthenticated
```

Notes on the flags:
- `--max-instances 1` is required: the build queue lives in memory, and one instance is
  the only writer of each target branch.
- `--allow-unauthenticated` only lets requests reach the service. Every request still needs
  a Google sign-in, and Drive access to the site folder decides what it may do.
- The container needs `git`; the default Node.js buildpack image includes it.

## 4. Point the extension at it

In the extension options, set the service address (the Cloud Run URL) and the OAuth client
ID. Then press "Show the toolbar on the sites' pages".

## Cost

Without presses there are no requests. Cloud Run scales to zero, and the free tier covers
a site like the sample by far. The Drive, Docs and Sheets APIs have no per-request charge.
