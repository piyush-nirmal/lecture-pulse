// Code Execution Proxy Controller
// Routes: POST /api/code/run  → Wandbox API (server-side, no CORS issues)
//         GET  /api/code/runtimes → Wandbox list.json

import { API_CONFIG } from '../config/apiConfig.js';

const WANDBOX_URL = API_CONFIG.wandbox.compileUrl;
const WANDBOX_LIST = API_CONFIG.wandbox.listUrl;

// Exact compiler names verified against Wandbox live API
const COMPILER_MAP = {
  javascript: { compiler: 'nodejs-20.17.0', filename: 'main.js' },
  typescript: { compiler: 'typescript-5.6.2', filename: 'main.ts' },
  python:     { compiler: 'cpython-3.12.16', filename: 'main.py' },
  ruby:       { compiler: 'ruby-4.0.2', filename: 'main.rb' },
  php:        { compiler: 'php-8.3.12', filename: 'main.php' },
  bash:       { compiler: 'bash', filename: 'main.sh' },
  go:         { compiler: 'go-1.27.4', filename: 'main.go' },
  rust:       { compiler: 'rust-1.100.0', filename: 'main.rs' },
  c:          { compiler: 'gcc-head-c', filename: 'main.c' },
  cpp:        { compiler: 'gcc-13.2.0', filename: 'main.cpp' },
  java:       { compiler: 'openjdk-jdk-21+35', filename: 'Main.java' },
  csharp:     { compiler: 'mono-6.12.0.199', filename: 'main.cs' },
  swift:      { compiler: 'swift-6.0.1', filename: 'main.swift' },
  r:          { compiler: 'r-4.4.1', filename: 'main.r' },
};

// POST /api/code/run
export async function runCode(req, res) {
  const { language = 'javascript', code = '' } = req.body;

  if (!code.trim()) {
    return res.status(400).json({ error: 'No code provided.' });
  }

  // If user posted HTML/CSS, return a preview descriptor
  if (language === 'html' || code.trim().toLowerCase().startsWith('<!doctype') || code.trim().toLowerCase().startsWith('<html')) {
    return res.json({
      language: 'html',
      compiler: 'Browser Live Preview Engine',
      status: '0',
      program_output: 'HTML document detected. Rendered in Live Preview.',
      isHtml: true,
      html: code,
    });
  }

  const runtime = COMPILER_MAP[language];
  if (!runtime) {
    return res.status(400).json({
      error: `Language "${language}" is not supported for server execution. Supported: ${Object.keys(COMPILER_MAP).join(', ')}`,
    });
  }

  try {
    const payload = {
      compiler: runtime.compiler,
      code,
      stdin: '',
    };

    const response = await fetch(WANDBOX_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return res.status(502).json({
        error: `Wandbox API returned HTTP ${response.status}`,
        detail: text.slice(0, 200),
      });
    }

    const result = await response.json();

    return res.json({
      language,
      compiler:         runtime.compiler,
      status:           result.status || '0',
      program_output:   result.program_output  || '',
      program_error:    result.program_error   || '',
      compiler_error:   result.compiler_error  || result.compiler_message || '',
      signal:           result.signal          || '',
    });
  } catch (err) {
    console.error('[CodeRun Error]', err.message);
    return res.status(500).json({
      error: 'Code execution proxy failed.',
      detail: err.message,
    });
  }
}

// GET /api/code/runtimes
export async function getRuntimes(req, res) {
  return res.json(Object.entries(COMPILER_MAP).map(([lang, cfg]) => ({
    language: lang,
    compiler: cfg.compiler,
  })));
}
