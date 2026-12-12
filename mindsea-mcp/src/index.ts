#!/usr/bin/env node
// Mindsea MCP server over stdio. Sign in first: npm run login
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { makeClient } from './auth.js';
import { supabaseDb } from './maps.js';
import { buildServer } from './server.js';

const server = buildServer(supabaseDb(makeClient()));
await server.connect(new StdioServerTransport());
console.error('mindsea-mcp ready');
