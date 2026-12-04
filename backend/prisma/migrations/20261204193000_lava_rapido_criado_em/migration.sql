ALTER TABLE "LavaRapido" ADD COLUMN "criadoEm" TIMESTAMP(3);

UPDATE "LavaRapido" AS lr
SET "criadoEm" = COALESCE(
  (SELECT MIN(s."aceitoEm") FROM "SolicitacaoOnboarding" s WHERE s."lavaRapidoId" = lr.id AND s."aceitoEm" IS NOT NULL),
  (SELECT MIN(p."criadoEm") FROM "Pedido" p WHERE p."lavaRapidoId" = lr.id),
  CURRENT_TIMESTAMP
);

ALTER TABLE "LavaRapido" ALTER COLUMN "criadoEm" SET NOT NULL;
ALTER TABLE "LavaRapido" ALTER COLUMN "criadoEm" SET DEFAULT CURRENT_TIMESTAMP;
