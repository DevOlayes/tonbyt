# TONBYT Facebook Campaign Studio

Private owner-only campaign workspace served at `/facebook-campaign/`.

## What is included

- Owner authentication reuses the existing TONBYT Admin session.
- Group library with manual entry and CSV-style multiline import, categories, promotion eligibility, notes, and a selected posting identity.
- Private image library stored in D1, with a 1.5 MB per-image limit.
- Workers AI image analysis, 10-version text generation, and image generation.
- Source templates for approved copy and links.
- Campaigns with 10 generated versions and one destination assignment per group or Page.
- Assisted group publishing: prepare and copy the post, open the group, confirm after publishing.
- Official Facebook Page publishing through Meta OAuth and the Pages API.
- Scheduled Page posts processed by the existing five-minute Worker cron.
- Campaign click tracking with TONBYT UTM parameters.

## Facebook platform boundaries

Meta does not provide a supported Groups API for discovering all joined groups or publishing to arbitrary groups. The application therefore uses a manually maintained/imported group library and user-confirmed group publishing. It does not automate Facebook UI actions or attempt to bypass spam controls.

The official Pages publishing flow requires a Meta developer app, the permissions `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`, and a Page where the connected person has the `CREATE_CONTENT` task. App Review / Advanced Access is needed before people outside the app's roles can use restricted permissions.

## Meta app setup

1. Create a Meta app and enable Facebook Login.
2. Add this exact Valid OAuth Redirect URI: `https://tonbyt.xyz/api/facebook-campaign/meta/callback`.
3. For initial testing, add the account owner as an app administrator, developer, or tester.
4. Add Worker secrets (never put these values in source control):

   ```sh
   npx wrangler secret put META_APP_ID --config apps/api/wrangler.jsonc
   npx wrangler secret put META_APP_SECRET --config apps/api/wrangler.jsonc
   ```

5. Set `META_REDIRECT_URI` only if the default callback URL is not used. `META_GRAPH_VERSION` defaults to `v27.0` in the Worker and can be overridden centrally.

## AI

The Worker uses the Cloudflare Workers AI binding:
- `@cf/google/gemma-4-26b-a4b-it` for campaign copy.
- `@cf/meta/llama-3.2-11b-vision-instruct` for image analysis.
- `@cf/black-forest-labs/flux-1-schnell` for generated visuals.

AI requests can incur Cloudflare Workers AI usage charges. The CI suite does not invoke AI models.

## Development

```sh
npm install
npm run dev --workspace=@tonbyt/facebook-campaign
npm run typecheck --workspace=@tonbyt/facebook-campaign
npm run build --workspace=@tonbyt/facebook-campaign
```

The root `build:deploy` script builds this workspace into `apps/api/public/facebook-campaign`.
