ALTER TYPE "HouseholdMember" RENAME VALUE 'wife' TO 'genesis';

UPDATE "Household"
SET "name" = 'Ben + Genesis'
WHERE "name" = 'Ben + Wife';

UPDATE "User"
SET
  "email" = 'genesis@example.com',
  "displayName" = 'Genesis'
WHERE "member" = 'genesis';
