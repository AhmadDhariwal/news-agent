# Put the website online

Do the steps in this order. The website is closed from the first minute: without a login nobody can read the news.

- You type every password and key yourself. Never send one in a chat, and never save one in a file.
- Names of buttons can change a little. Stop and ask when you see something very different.
- Run the commands in PowerShell in this folder: `cd C:\Users\ahmad.hassan\Desktop\news-agent-web\web`

## 1. A database user that can only read

1. Open the [Neon Console](https://console.neon.tech), choose the project of the news system, then **SQL Editor**.
2. Copy everything from `server/db/web-reader.sql` into it and press **Run**.
   **You should see:** a list with 9 names: `articles`, `categories`, `edition_items`, `editions`, `poems`, `sources`, `stories`, `story_details`, `story_versions`. The names `settings`, `run_log` and `alerts` are not there.
3. Open **Roles**, find `web_reader`, open its menu and choose **Reset password**. Keep this window open.
   **You should see:** a new password. It is shown only once. If you lose it, reset it again.
4. In the SQL Editor run this check:
   ```sql
   SELECT count(*) FROM pg_auth_members WHERE member = 'web_reader'::regrole;
   ```
   **You should see:** `0`. With another number, stop: the user has more rights than it should.

## 2. Cloudflare account

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) and switch on two-factor login.
2. Open **Workers & Pages**.
   **You should see:** your address, such as `your-name.workers.dev`. The website will be `https://daily-brief.your-name.workers.dev`.

## 3. The login, only for you

1. Open **Zero Trust** and choose a team name and the **Free** plan. Cloudflare asks for payment details here too, but the free plan costs nothing.
2. Open **Settings**.
   **You should see:** your team domain, such as `your-team.cloudflareaccess.com`.
3. Open **Access controls > Applications > Create new application > Self-hosted**. Add the public hostname `daily-brief.your-name.workers.dev`, without a path.
4. Add a policy: action **Allow**, include **Emails**, and only your own email address. Do not choose "Everyone" or an email domain. Save it.
5. Open the application again with **Edit > Additional settings** and copy the **Application Audience (AUD) Tag**.
   **You should see:** a long line of letters and numbers.

## 4. Connect Cloudflare with the database

1. In Neon open **Connect**. Choose the role `web_reader` and switch **Connection pooling** off. Copy the address.
2. In Cloudflare open **Hyperdrive > Create configuration**. Name it `daily-brief`, paste the address, and switch **caching** off, so that a new edition appears at once.
   **You should see:** the new configuration with an ID. The ID is not a secret.
3. Open `wrangler.jsonc` and put this ID in the place of the zeros after `"hyperdrive"`.

## 5. First deployment

1. Log in: `npx wrangler login`
   **You should see:** a browser page. Press **Allow**.
2. Save the two settings of the login. Each command asks for the value:
   ```powershell
   npx wrangler secret put TEAM_DOMAIN
   npx wrangler secret put POLICY_AUD
   ```
   The first is `https://your-team.cloudflareaccess.com`, with `https://` and without `/` at the end. The second is the AUD tag. When it asks to create the Worker `daily-brief`, answer yes.
   **You should see:** "Success" two times.
3. Build and deploy:
   ```powershell
   npm run build
   npx wrangler deploy
   ```
   **You should see:** the address of your website.

## 6. Check it

1. Open the address in a private window. **You should see:** the login page of Cloudflare, not the news.
2. Type another email address. **You should see:** no code arrives.
3. Type your own address and the code from the email. **You should see:** the news.
4. Open `/api/home` behind the address in a new private window. **You should see:** the login page again.
5. In Cloudflare open **Workers & Pages > daily-brief > Metrics** after some visits and look at **CPU time**. The free plan allows about 10 ms for one request. With "Exceeded CPU" errors, tell the developer before you pay for anything.

If the page says "The news could not be loaded" after some days, your login has ended. Reload the page and log in again.

## Go back or switch it off

- **An older version:** `npx wrangler rollback`. **You should see:** a question, then the older version is online.
- **Switch it off:** **Workers & Pages > daily-brief > Settings > Domains & Routes**, then **Disable** beside `workers.dev`. The next deployment switches it on again.
- **Close the database:** reset the password of `web_reader` in Neon. The website can then read nothing. The news emails go on, because they use another user.
