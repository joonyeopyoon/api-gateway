#!/usr/bin/env node
// HS256 JWT 생성 — jsonwebtoken 의존성 없이 Node.js crypto만 사용
const crypto = require('crypto');

const sub    = process.argv[2] || 'user-001';
const email  = process.argv[3] || 'dev@eco2.io';
const roles  = JSON.parse(process.argv[4] || '["user"]');
const expiry = parseInt(process.argv[5] || '3600', 10); // seconds
const secret = process.env.JWT_SECRET || 'eco2-local-dev-secret';

const now = Math.floor(Date.now() / 1000);

const header  = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
const payload = Buffer.from(JSON.stringify({ sub, email, roles, iat: now, exp: now + expiry })).toString('base64url');
const sig     = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');

console.log(`${header}.${payload}.${sig}`);
