# Test-only environment for the audit. Points at the isolated test DB (port 3307 copy) and a copied uploads folder.
# Never use these values in production.
export DATABASE_URL="mysql://root@127.0.0.1:3307/beprc_newsletter_test"
export AUTH_SECRET="audit-test-secret-0123456789abcdef0123456789abcdef"
export SITE_URL="http://localhost:3100"
export UPLOAD_DIR="${AUDIT_UPLOAD_DIR:-D:/Beprc_Ali/audit-work/uploads}"
export PORT=3100
export NEXT_DIST_DIR=".next-audit"
