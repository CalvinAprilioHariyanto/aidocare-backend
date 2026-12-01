-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "intakeAt" TIMESTAMPTZ(6),
ADD COLUMN     "intakeBrief" JSONB,
ADD COLUMN     "intakeRaw" JSONB;
