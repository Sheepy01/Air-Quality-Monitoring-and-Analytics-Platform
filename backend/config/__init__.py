# Local MySQL (docker-compose) goes through PyMySQL posing as MySQLdb.
# Production uses Postgres via DATABASE_URL and may not ship PyMySQL at all.
try:
    import pymysql
except ImportError:  # pragma: no cover - only absent in the Postgres deployment
    pymysql = None
else:
    pymysql.version_info = (2, 2, 1, "final", 0)
    pymysql.install_as_MySQLdb()
