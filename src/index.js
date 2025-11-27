/**
 * The Telegram Connector is a scheduled Cloudflare Worker that fetches messages from Telegram channels and stores them by running a container using `env.CONTAINER`
 * 
 * ## Best Practices
 * - Simplicity, reliability, and efficiency.
 * - Stick to JSDoc for specifications, documentation, and type definitions.
 * - Robust error handling and logging techniques with succinct messages. Wrapping each data processing stage in a try-catch block, validating all inputs and outputs, and using `INFO` and `ERROR` levels with detailed contextual information, such as processing stage, task name, etc.
 * - Concise code with minimal formatting and indentation, which prioritizes descriptive element naming and log messages over inline comments to achieve readability.
 * 
 * ## Additional Documentation
 *
 * ### Containers in Cloudflare Worker
 * ```js
 * import { Container, getContainer } from "@cloudflare/containers";
 *
 * export class MyContainer extends Container {
 *   defaultPort = 4000; // Port the container is listening on
 *   sleepAfter = "10m"; // Stop the instance if requests not sent for 10 minutes
 * }
 *
 * export default {
 *   async fetch(request, env) {
 *     const { "session-id": sessionId } = await request.json();
 *     // Get the container instance for the given session ID
 *     const containerInstance = getContainer(env.MY_CONTAINER, sessionId);
 *     // Pass the request to the container instance on its default port
 *     return containerInstance.fetch(request);
 *   },
 * };
 * ```
 */

import { Container, getContainer } from "@cloudflare/containers"
import { env } from "cloudflare:workers"

export class MyContainer extends Container {
  defaultPort = 8080
  sleepAfter = "10s"

  envVars = {
    TIMESCALE_CONNECTION: env.TIMESCALE_CONNECTION,
    TELEGRAM_ACCOUNTS: env.TELEGRAM_ACCOUNTS,
  }
}

export default {
  async scheduled(ctx, env) {
    const accounts = JSON.parse(env.TELEGRAM_ACCOUNTS || "[]")
    console.log(`INFO: Starting scheduled run for ${accounts.length} accounts`)
    const results = { success: [], failed: [] }

    const processAccount = async (account) => {
      try {
        console.log(`INFO: Processing account ${account.id}`)
        const containerInstance = getContainer(env.CONTAINER, account.id)
        
        const response = await containerInstance.fetch("https://container/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            apiId: account.apiId,
            apiHash: account.apiHash,
            sessionStr: account.sessionStr,
          }),
        })

        if (!response.ok) {
          throw new Error(`Container returned ${response.status}: ${await response.text()}`)
        }

        results.success.push(account.id)
        console.log(`INFO: Successfully processed account ${account.id}`)
      } catch (e) {
        results.failed.push({ id: account.id, error: e.message })
        console.error(`ERROR: Failed to process account ${account.id}:`, e.message)
      }
    }

    await Promise.all(accounts.map(processAccount))

    const summary = `Completed: ${results.success.length} success, ${results.failed.length} failed`
    console.log(`INFO: ${summary}`)
    
    if (results.failed.length > 0) {
      return new Response(JSON.stringify(results), { status: 207, headers: { "Content-Type": "application/json" } })
    }
    return new Response(summary, { status: 200 })
  },
}
