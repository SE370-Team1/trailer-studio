#!/usr/bin/env node
// A local MCP client: same inputs and outputs as an agent, no external model or account.
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const [project, action, raw = '{}', ...extra] = process.argv.slice(2)
const names = { inventory:'garageband_library_inventory', search:'garageband_library_search', sfx:'garageband_find_sfx' }
if (!project || !Object.hasOwn(names,action) || extra.length) {
  console.error("Usage: node bin/garageband-library.js <project folder> inventory|search|sfx '[JSON arguments]'")
  process.exitCode=2
} else {
  const client = new Client({name:'local-library-browser',version:'1'})
  try {
    const args = JSON.parse(raw)
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('pass a JSON object')
    await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./garageband-mcp.js',import.meta.url)),'--project',project]}))
    const r=await client.callTool({name:names[action],arguments:args})
    if (r.isError) throw new Error(r.content[0]?.text ?? 'server error')
    console.log(r.content[0].text)
  } catch (e) { console.error(e.message); process.exitCode=1 }
  finally { await client.close() }
}
