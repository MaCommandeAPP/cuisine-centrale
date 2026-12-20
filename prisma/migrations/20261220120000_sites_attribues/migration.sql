-- CreateTable
CREATE TABLE "_AccesSites" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_AccesSites_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_AccesSites_B_index" ON "_AccesSites"("B");

-- AddForeignKey
ALTER TABLE "_AccesSites" ADD CONSTRAINT "_AccesSites_A_fkey" FOREIGN KEY ("A") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AccesSites" ADD CONSTRAINT "_AccesSites_B_fkey" FOREIGN KEY ("B") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Les directeurs voient aussi leurs sites dirigés comme sites attribués
INSERT INTO "_AccesSites" ("A", "B") SELECT s.id, s."directeurId" FROM "SiteGestion" s WHERE s."directeurId" IS NOT NULL ON CONFLICT DO NOTHING;
