-- Iuran setoran per KK: rincian item per KK × jumlah KK aktif RT pada bulan tagihan.
CREATE TYPE "DueBasis" AS ENUM ('PER_RT', 'PER_HOUSEHOLD');

ALTER TABLE "rt_dues" ADD COLUMN "basis" "DueBasis" NOT NULL DEFAULT 'PER_RT';

-- Jumlah KK yang ditagihkan dicatat pada rincian setoran & tagihan lunas.
ALTER TABLE "rt_deposit_items" ADD COLUMN "households" INTEGER;
ALTER TABLE "rt_due_bills" ADD COLUMN "households" INTEGER;
