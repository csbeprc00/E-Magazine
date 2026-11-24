-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'EDITOR',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Setting` (
    `key` VARCHAR(100) NOT NULL,
    `value` TEXT NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Issue` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(150) NOT NULL,
    `volume` INTEGER NOT NULL DEFAULT 1,
    `number` INTEGER NOT NULL,
    `titleBn` VARCHAR(255) NOT NULL,
    `titleEn` VARCHAR(255) NOT NULL,
    `periodBn` VARCHAR(150) NOT NULL,
    `periodEn` VARCHAR(150) NOT NULL,
    `summaryBn` TEXT NULL,
    `summaryEn` TEXT NULL,
    `editorialBn` TEXT NULL,
    `editorialEn` TEXT NULL,
    `coverImage` VARCHAR(500) NULL,
    `pdfUrl` VARCHAR(500) NULL,
    `pageCount` INTEGER NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `splitStatus` VARCHAR(20) NULL,
    `splitMessage` TEXT NULL,
    `splitAt` DATETIME(3) NULL,
    `pagesRendered` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Issue_slug_key`(`slug`),
    INDEX `Issue_status_publishedAt_idx`(`status`, `publishedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Article` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `issueId` INTEGER NOT NULL,
    `slug` VARCHAR(150) NOT NULL,
    `titleBn` VARCHAR(255) NOT NULL,
    `titleEn` VARCHAR(255) NULL,
    `summaryBn` TEXT NULL,
    `summaryEn` TEXT NULL,
    `bodyBn` LONGTEXT NULL,
    `bodyEn` LONGTEXT NULL,
    `authorBn` VARCHAR(255) NULL,
    `authorEn` VARCHAR(255) NULL,
    `coverImage` VARCHAR(500) NULL,
    `category` VARCHAR(40) NULL,
    `section` VARCHAR(150) NULL,
    `pageStart` INTEGER NULL,
    `pageEnd` INTEGER NULL,
    `source` VARCHAR(10) NOT NULL DEFAULT 'manual',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `views` INTEGER NOT NULL DEFAULT 0,
    `createdById` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Article_status_publishedAt_idx`(`status`, `publishedAt`),
    INDEX `Article_category_idx`(`category`),
    UNIQUE INDEX `Article_issueId_slug_key`(`issueId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Subscriber` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(150) NULL,
    `lang` VARCHAR(5) NOT NULL DEFAULT 'bn',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Subscriber_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Article` ADD CONSTRAINT `Article_issueId_fkey` FOREIGN KEY (`issueId`) REFERENCES `Issue`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Article` ADD CONSTRAINT `Article_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

