-- Bancos extras para testes (Vitest) e E2E (Cypress). O usuário `cinemaratona` é criado pela
-- imagem a partir de MARIADB_USER/MARIADB_PASSWORD (do .env); aqui só concedemos acesso.
CREATE DATABASE IF NOT EXISTS cinemaratona_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS cinemaratona_e2e CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON cinemaratona_test.* TO 'cinemaratona'@'%';
GRANT ALL PRIVILEGES ON cinemaratona_e2e.* TO 'cinemaratona'@'%';
FLUSH PRIVILEGES;
