# Test-only environment for the audit. Points at the isolated test DB (port 3307 copy) and a copied uploads folder.
# Never use these values in production.
export DATABASE_URL="mysql://root@127.0.0.1:3307/beprc_newsletter_test"
export AUTH_SECRET="audit-test-secret-0123456789abcdef0123456789abcdef"
export SITE_URL="http://localhost:3100"
export UPLOAD_DIR="${AUDIT_UPLOAD_DIR:-C:/Users/Administrator/AppData/Local/Temp/claude/40c28311fac6eb9f/be24e8aa-6486-4f4d-a047-38aafd0d451b/scratchpad/uploads}"
export PORT=3100
