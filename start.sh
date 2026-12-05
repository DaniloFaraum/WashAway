#!/usr/bin/env bash
# Sobe o WashAway inteiro: PostgreSQL (Docker) + back-end + painel (admin-front) + app (Expo web).
#
#   ./start.sh            sobe tudo (Ctrl+C derruba)
#   ./start.sh stop       derruba o que este script subiu
#   ./start.sh status     mostra o que está no ar
#   SEM_DADOS=1 ./start.sh   não roda prisma:demo / prisma:popular
#
# Nunca roda o seed (ele apaga o banco). prisma:demo e prisma:popular só inserem.
set -uo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN="$RAIZ/.run"; LOGS="$RUN/logs"; mkdir -p "$LOGS"
PORTA_DB=5433; PORTA_API=4000; PORTA_PAINEL=5173; PORTA_APP="${PORTA_APP:-8082}"   # 8081 costuma estar ocupada por outro projeto
export PUBLIC_API_URL="${PUBLIC_API_URL:-http://localhost:$PORTA_API}"

# Docker: no WSL só existe o docker.exe do Docker Desktop.
if command -v docker >/dev/null 2>&1; then DOCKER=docker
elif [ -x "/mnt/c/Program Files/Docker/Docker/resources/bin/docker.exe" ]; then DOCKER="/mnt/c/Program Files/Docker/Docker/resources/bin/docker.exe"
else DOCKER=""; fi

cor() { printf '\033[1;36m%s\033[0m\n' "$*"; }
erro() { printf '\033[1;31m%s\033[0m\n' "$*" >&2; }

parar() {
  for nome in api painel app; do
    [ -f "$RUN/$nome.pid" ] || continue
    pid="$(cat "$RUN/$nome.pid")"
    # derruba o grupo de processos inteiro (npm -> node)
    kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
    rm -f "$RUN/$nome.pid"
  done
}

esperar() { # url nome tentativas
  for _ in $(seq 1 "${3:-60}"); do curl -s -m 3 -o /dev/null "$1" && return 0; sleep 2; done
  erro "$2 não respondeu em $1 — veja $LOGS"; return 1
}

dono_da_porta() { ss -ltnp 2>/dev/null | grep -E "[:.]$1 " | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2; }
liberar_porta() { # só fecha processo que é deste projeto
  pid="$(dono_da_porta "$1")"; [ -n "$pid" ] || return 0
  if tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -q "$RAIZ" || readlink "/proc/$pid/cwd" 2>/dev/null | grep -q "^$RAIZ"; then
    kill "$pid" 2>/dev/null; sleep 1
  else erro "Porta $1 ocupada por outro programa (pid $pid) — não é do WashAway, não vou fechar."; return 1; fi
}

case "${1:-}" in
  stop) parar; cor "WashAway parado (o PostgreSQL continua no Docker)."; exit 0;;
  status)
    for par in "PostgreSQL:$PORTA_DB" "API:$PORTA_API" "Painel:$PORTA_PAINEL" "App:$PORTA_APP"; do
      n="${par%%:*}"; p="${par##*:}"
      if ss -ltn 2>/dev/null | grep -q ":$p "; then echo "$n  porta $p  no ar"; else echo "$n  porta $p  fora"; fi
    done
    echo; echo "Logins: lava-rápido 45123987000110 / admin | equipe dev@washaway.dev / demo1234 | app mariana@exemplo.com / 123456"
    exit 0;;
esac

cd "$RAIZ" || exit 1
branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null)"
[ "$branch" = "main" ] || erro "Atenção: você está na branch '$branch', não na main."
parar

cor "1/5 PostgreSQL"
[ -n "$DOCKER" ] || { erro "Docker não encontrado."; exit 1; }
(cd backend && "$DOCKER" compose up -d --wait postgres) >"$LOGS/docker.log" 2>&1 || { erro "Falha ao subir o PostgreSQL:"; tail -n 15 "$LOGS/docker.log"; exit 1; }

cor "2/5 Dependências"
for d in backend admin-front app_mobile; do
  [ -d "$d/node_modules" ] || (cd "$d" && npm install --no-audit --no-fund >"$LOGS/npm-$d.log" 2>&1) || { erro "npm install falhou em $d"; exit 1; }
done

cor "3/5 Banco (migrations + dados de demonstração)"
(
  cd backend
  npx prisma generate >"$LOGS/prisma.log" 2>&1 && npx prisma migrate deploy >>"$LOGS/prisma.log" 2>&1
) || { erro "Prisma falhou:"; tail -n 15 "$LOGS/prisma.log"; exit 1; }
if [ -z "${SEM_DADOS:-}" ]; then
  (cd backend && npm run --silent prisma:demo && npm run --silent prisma:popular) >"$LOGS/dados.log" 2>&1 || { erro "Falha ao popular:"; tail -n 15 "$LOGS/dados.log"; exit 1; }
  tail -n 4 "$LOGS/dados.log"
fi

cor "4/5 Serviços"
echo "  PostgreSQL ........ porta $PORTA_DB"
echo "  API (back-end) .... porta $PORTA_API"
echo "  Painel (admin) .... porta $PORTA_PAINEL"
echo "  App do cliente .... porta $PORTA_APP"
for p in $PORTA_API $PORTA_PAINEL $PORTA_APP; do liberar_porta "$p" || exit 1; done
(cd backend && setsid npx tsx src/server.ts >"$LOGS/api.log" 2>&1 & echo $! >"$RUN/api.pid")
(cd admin-front && setsid npm run dev -- --host 0.0.0.0 --port $PORTA_PAINEL --strictPort >"$LOGS/painel.log" 2>&1 & echo $! >"$RUN/painel.pid")
(cd app_mobile && CI=1 EXPO_NO_TELEMETRY=1 setsid npx expo start --web --port $PORTA_APP >"$LOGS/app.log" 2>&1 & echo $! >"$RUN/app.pid")
trap 'echo; cor "Parando..."; parar; exit 0' INT TERM

cor "5/5 Aguardando subir (o app web leva uns minutos na primeira abertura)"
esperar "http://localhost:$PORTA_API/api-docs/" "API" 40 || exit 1
esperar "http://localhost:$PORTA_PAINEL/" "Painel" 40 || exit 1
# O app web compila o bundle na 1ª abertura: espera a porta (até ~4 min), sem derrubar o resto se demorar.
esperar "http://localhost:$PORTA_APP/" "App" 120 || erro "O app ainda está compilando; continue tentando http://localhost:$PORTA_APP"

estado() { curl -s -m 3 -o /dev/null "http://localhost:$1/" && echo "no ar" || echo "iniciando"; }

cat <<MSG

======================  WASHAWAY NO AR — LOGINS DA DEMONSTRAÇÃO  ======================

 1) PAINEL DO LAVA-RÁPIDO (dono)        porta $PORTA_PAINEL   $(estado $PORTA_PAINEL)
    http://localhost:$PORTA_PAINEL
    CNPJ:   45123987000110
    Senha:  admin                        (empresa: Lava Jato Vila Madalena, a mais completa)

 2) PAINEL DA EQUIPE / ADMIN DA PLATAFORMA   porta $PORTA_PAINEL   (mesma tela de login)
    http://localhost:$PORTA_PAINEL  → clique em "Entrar como equipe WashAway"
    E-mail: dev@washaway.dev
    Senha:  demo1234

 3) APP DO CLIENTE (web)                porta $PORTA_APP   $(estado $PORTA_APP)
    http://localhost:$PORTA_APP
    E-mail: mariana@exemplo.com
    Senha:  123456                       (outros clientes: carlos@, juliana@, rafael.nunes@,
                                          camila.ferreira@ ... @exemplo.com — mesma senha)

 4) API / SWAGGER                       porta $PORTA_API   $(estado $PORTA_API)
    http://localhost:$PORTA_API/api-docs   (login interno: mesmo e-mail/senha da equipe)

 5) POSTGRESQL                          porta $PORTA_DB   (banco washaway, usuário/senha washaway)

 Logs: $LOGS
 Ctrl+C derruba tudo (ou ./start.sh stop em outro terminal)
=======================================================================================
MSG
# fica vivo até Ctrl+C
while true; do sleep 3600 & wait $!; done
