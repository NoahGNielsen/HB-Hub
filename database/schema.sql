-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: xxx
-- Generation Time: Oct 06, 2026 at 06:48 PM
-- Server version: 8.4.11-11
-- PHP Version: 8.4.26

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `xxx`
--

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-AdminLog`
--

CREATE TABLE `HBHub-AdminLog` (
  `adminLogId` bigint UNSIGNED NOT NULL,
  `adminLogByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who did it, NULL for an automatic ban (user.autoban) or when the admin''s account is gone',
  `adminLogAction` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'What was done, like user.view or chat.kick (ADMIN_LOG_ACTIONS in src/assets/php/adminLog.php)',
  `adminLogUserId` int UNSIGNED DEFAULT NULL COMMENT 'The user it was about, NULL when it was not about one',
  `adminLogChatId` int UNSIGNED DEFAULT NULL COMMENT 'The chat it was about, NULL when it was not about one',
  `adminLogData` json DEFAULT NULL COMMENT 'Details, like {"amount": -500} for chips or {"messageId": 12}. Never a password, name or message text',
  `adminLogReason` varchar(500) DEFAULT NULL COMMENT 'Why, as the admin typed it in the popup before doing it. NULL when none was given, and for opening a page or an automatic ban',
  `adminLogTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Everything site admins do in the admin panel, opening a user or chat included, and automatic bans for a banned profile picture. Kept for a year (src/assets/php/adminLog.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Announcements`
--

CREATE TABLE `HBHub-Announcements` (
  `announcementId` int UNSIGNED NOT NULL,
  `announcementByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who sent it, NULL once that account is gone',
  `announcementText` varchar(500) NOT NULL COMMENT 'What it says, on one line',
  `announcementLink` varchar(255) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'A path on the site the notification links to, like /games/, NULL for none',
  `announcementRecipients` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'How many users got it',
  `announcementCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Notifications site admins sent to every user from the admin panel (src/assets/php/announcements.php). Deleted when taken back';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Attachments`
--

CREATE TABLE `HBHub-Attachments` (
  `attachmentId` int UNSIGNED NOT NULL,
  `attachmentType` varchar(25) NOT NULL,
  `attachmentKey` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Random name of the file on disk, in pictures/ in attachments_path from the config',
  `attachmentUploadTime` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Profile pictures and group chat icons, as files on disk (src/assets/php/pictureFiles.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BaccaratInvites`
--

CREATE TABLE `HBHub-BaccaratInvites` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who is invited',
  `invitedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The host who invited them, NULL once that account is gone',
  `inviteTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BaccaratPlayerRounds`
--

CREATE TABLE `HBHub-BaccaratPlayerRounds` (
  `playerRoundId` bigint UNSIGNED NOT NULL,
  `roundId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'NULL once the room is gone',
  `roomType` tinyint UNSIGNED NOT NULL COMMENT 'The room''s type then: 1 Public, 2 Invite-only, 3 Code, 4 Solo',
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL,
  `playersInRound` tinyint UNSIGNED NOT NULL COMMENT 'How many players bet on the hand, this one included',
  `playerBetPlayer` bigint UNSIGNED NOT NULL DEFAULT '0',
  `playerBetBanker` bigint UNSIGNED NOT NULL DEFAULT '0',
  `playerBetTie` bigint UNSIGNED NOT NULL DEFAULT '0',
  `playerBetPlayerPair` bigint UNSIGNED NOT NULL DEFAULT '0',
  `playerBetBankerPair` bigint UNSIGNED NOT NULL DEFAULT '0',
  `playerWagered` bigint UNSIGNED NOT NULL COMMENT 'All the bets together',
  `playerPayout` bigint UNSIGNED NOT NULL COMMENT 'What the bets paid back, the bets included',
  `playerNet` bigint NOT NULL COMMENT 'Chips won (positive) or lost (negative) in the round',
  `playerResult` varchar(4) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'win, loss or push, by whether the bets won or lost chips together',
  `playerLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was paid out',
  `playerTimestamp` datetime NOT NULL COMMENT 'UTC, when the round was paid out'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BaccaratRooms`
--

CREATE TABLE `HBHub-BaccaratRooms` (
  `roomId` int UNSIGNED NOT NULL,
  `roomName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `roomType` tinyint UNSIGNED NOT NULL COMMENT '1 Public (listed in the lobby)\r\n2 Invite-only (only invited users can join, also with the code)\r\n3 Code (anyone with the code can join)\r\n4 Solo (just the one who made it)',
  `roomCode` char(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Join code: capital letters and digits, without 0 O 1 I L',
  `roomMinBet` int UNSIGNED NOT NULL COMMENT 'The least a player''s bets on a hand can be together',
  `roomHostUserId` int UNSIGNED DEFAULT NULL,
  `roomPhase` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Waiting for bets\r\n2 Betting\r\n3 Dealing\r\n4 Results (the same as in roomState)',
  `roomRevision` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Goes up on every change, so the table can tell when nothing changed since it last asked',
  `roomDeadline` bigint UNSIGNED DEFAULT NULL COMMENT 'Unix time in milliseconds when a timer runs out and the round moves on by itself, NULL when nothing is timed',
  `roomState` json NOT NULL COMMENT 'The shoe, bets and cards (src/assets/php/casino/baccarat/round.php). Never sent to players as it is, as it has the order of the cards',
  `roomCreatedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BaccaratRounds`
--

CREATE TABLE `HBHub-BaccaratRounds` (
  `roundId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'NULL once the room is gone',
  `roundStartedTimestamp` datetime NOT NULL COMMENT 'UTC, the first bet on it',
  `roundDealtTimestamp` datetime DEFAULT NULL COMMENT 'UTC, NULL when it was never dealt (every bet was taken back)',
  `roundEndedTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when it was paid out',
  `roundPlayerCards` varchar(16) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The Player''s cards once it has ended, like "AS 9H" (rank and suit)',
  `roundBankerCards` varchar(16) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The Banker''s cards once it has ended',
  `roundPlayerTotal` tinyint UNSIGNED DEFAULT NULL,
  `roundBankerTotal` tinyint UNSIGNED DEFAULT NULL,
  `roundWinner` varchar(6) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'player, banker or tie, NULL until it has ended',
  `roundPlayerPair` tinyint(1) DEFAULT NULL COMMENT '1 when the Player''s first two cards were a pair',
  `roundBankerPair` tinyint(1) DEFAULT NULL COMMENT '1 when the Banker''s first two cards were a pair'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BaccaratSeats`
--

CREATE TABLE `HBHub-BaccaratSeats` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL COMMENT '1-6, left to right',
  `seatSittingOut` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 Sitting out, so the next hands are dealt without them',
  `seatJoinedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `seatLastSeenTimestamp` datetime NOT NULL COMMENT 'UTC, kept up to date while the table is open, to tell who is away'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BannedAvatars`
--

CREATE TABLE `HBHub-BannedAvatars` (
  `bannedAvatarId` int UNSIGNED NOT NULL,
  `bannedAvatarHash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'SHA-256 of the file, as lowercase hex',
  `bannedAvatarType` varchar(25) NOT NULL,
  `bannedAvatarKey` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Random name of the copy''s file on disk, in bannedPictures/ in attachments_path from the config, so it can still be seen after the account changes or loses its picture',
  `bannedAvatarFingerprints` blob DEFAULT NULL COMMENT '32-byte difference hashes of the picture and crops of it, for similar copies. NULL until worked out, empty when it can''t be read or is too plain',
  `bannedAvatarFromUserId` int UNSIGNED DEFAULT NULL COMMENT 'The banned account it was the picture of, NULL when an admin uploaded it',
  `bannedAvatarAddedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who banned the account or uploaded the picture',
  `bannedAvatarMatchCount` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'How many uploads it has caught (and banned)',
  `bannedAvatarLastMatchTimestamp` datetime DEFAULT NULL,
  `bannedAvatarCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Profile pictures that ban the account uploading them (src/assets/php/bannedAvatars.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BlackjackInvites`
--

CREATE TABLE `HBHub-BlackjackInvites` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who is invited',
  `invitedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The host who invited them, NULL once that account is gone',
  `inviteTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BlackjackPlayerRounds`
--

CREATE TABLE `HBHub-BlackjackPlayerRounds` (
  `playerRoundId` bigint UNSIGNED NOT NULL,
  `roundId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'NULL once the room is gone',
  `roomType` tinyint UNSIGNED NOT NULL COMMENT 'The room''s type then: 1 Public, 2 Invite-only, 3 Code, 4 Solo',
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL,
  `playersInRound` tinyint UNSIGNED NOT NULL COMMENT 'How many players were dealt in, this one included',
  `playerBet` bigint UNSIGNED NOT NULL COMMENT 'The bet the hand was dealt with',
  `playerWagered` bigint UNSIGNED NOT NULL COMMENT 'Everything bet on the hands: the bet, doubles and splits (not insurance)',
  `playerInsurance` bigint UNSIGNED NOT NULL DEFAULT '0' COMMENT 'What insurance cost, 0 without',
  `playerPayout` bigint UNSIGNED NOT NULL COMMENT 'What the hands paid back, the bets included',
  `playerInsurancePayout` bigint UNSIGNED NOT NULL DEFAULT '0',
  `playerNet` bigint NOT NULL COMMENT 'Chips won (positive) or lost (negative) in the round, insurance included',
  `playerResult` varchar(9) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'From the hands, not insurance: blackjack, otherwise win, loss or push by whether the hands won or lost chips together',
  `playerHands` tinyint UNSIGNED NOT NULL COMMENT '1, or up to 3 after splitting',
  `playerHits` smallint UNSIGNED NOT NULL DEFAULT '0',
  `playerStands` smallint UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Stood by the player (not counting doubles, or 21 standing by itself)',
  `playerDoubles` smallint UNSIGNED NOT NULL DEFAULT '0',
  `playerSplits` smallint UNSIGNED NOT NULL DEFAULT '0',
  `playerAutoStands` smallint UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Stood for the player: out of time, away or gone',
  `playerInsuranceTaken` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 when insurance was offered and taken',
  `playerHandsDetail` json NOT NULL COMMENT 'Every hand: [{"cards": ["AS", "KD"], "bet": 10, "doubled": false, "result": "blackjack", "payout": 25}]',
  `playerLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was paid out',
  `playerTimestamp` datetime NOT NULL COMMENT 'UTC, when the round was paid out'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BlackjackRooms`
--

CREATE TABLE `HBHub-BlackjackRooms` (
  `roomId` int UNSIGNED NOT NULL,
  `roomName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `roomType` tinyint UNSIGNED NOT NULL COMMENT '1 Public (listed in the lobby)\r\n2 Invite-only (only invited users can join, also with the code)\r\n3 Code (anyone with the code can join)\r\n4 Solo (just the one who made it)',
  `roomCode` char(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Join code: capital letters and digits, without 0 O 1 I L',
  `roomMinBet` int UNSIGNED NOT NULL,
  `roomHostUserId` int UNSIGNED DEFAULT NULL,
  `roomPhase` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Waiting for bets\r\n2 Betting\r\n3 Insurance\r\n4 Players'' turns\r\n5 Dealer''s turn\r\n6 Results (the same as in roomState)',
  `roomRevision` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Goes up on every change, so the table can tell when nothing changed since it last asked',
  `roomDeadline` bigint UNSIGNED DEFAULT NULL COMMENT 'Unix time in milliseconds when a timer runs out and the round moves on by itself, NULL when nothing is timed',
  `roomState` json NOT NULL COMMENT 'The shoe, bets and hands (src/assets/php/casino/blackjack/round.php). Never sent to players as it is, as it has the hole card and the order of the cards',
  `roomCreatedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BlackjackRounds`
--

CREATE TABLE `HBHub-BlackjackRounds` (
  `roundId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'NULL once the room is gone',
  `roundStartedTimestamp` datetime NOT NULL COMMENT 'UTC, the first bet on it',
  `roundDealtTimestamp` datetime DEFAULT NULL COMMENT 'UTC, NULL when it was never dealt (every bet was taken back)',
  `roundEndedTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when it was paid out',
  `roundDealerCards` varchar(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The dealer''s cards once it has ended, like "AS 9H" (rank and suit)',
  `roundDealerTotal` tinyint UNSIGNED DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BlackjackSeats`
--

CREATE TABLE `HBHub-BlackjackSeats` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL COMMENT '1-5, left to right, and the order players take their turns in',
  `seatSittingOut` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 Sitting out, so the next hands are dealt without them',
  `seatJoinedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `seatLastSeenTimestamp` datetime NOT NULL COMMENT 'UTC, kept up to date while the table is open, to tell who is away'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-BlockfallGames`
--

CREATE TABLE `HBHub-BlockfallGames` (
  `gameId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `gameMode` tinyint UNSIGNED DEFAULT NULL COMMENT '1 Enduro (until it tops out), the only mode now\r\n2 Rush (60 seconds) and 3 Sprint (20 lines): old modes, no longer played or on the leaderboard\r\nNULL until it starts',
  `gameSecret` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the random secret the pieces are shuffled from (the page only gets the next few). Empty once the game is over',
  `gameState` varchar(600) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing (once started), the server''s copy of the game as JSON: the well, the piece in play, the hold and the counters (see blockfall.php). Empty otherwise',
  `gameTicks` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ticks of 10 ms played, as far as the server has played it',
  `gameScore` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Points, as the server counted them',
  `gameLines` mediumint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Lines cleared, as the server counted them',
  `gamePieces` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Pieces that have come in',
  `gamePauses` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many times it was paused (more than 10 and it doesn''t count)',
  `gamePausedMs` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How long it has been paused in all, in ms, not counting the pause it''s in now',
  `gamePausedTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the pause it''s in now started, NULL while the clock runs',
  `gameMs` int UNSIGNED DEFAULT NULL COMMENT 'How long it was played, in ms, without its pauses. Set when it ends with a report (not when it''s left or scripted)',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing (or ready to start, while gameStartTimestamp is NULL)\r\n1 Finished (topped out, or in the old Rush and Sprint modes their time up or 20 lines): counts\r\n2 Left (started another game first)\r\n3 Scripted (a key press or tap came from code)\r\n4 Out of time (the ticks didn''t keep time with the server''s clock)\r\n5 Bad moves (the server''s copy couldn''t play the same game)\r\n6 Too many pauses\r\n3-6 are the anticheat, and only count as played',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was made',
  `gameCreatedTimestamp` datetime(3) NOT NULL COMMENT 'UTC, when it was made (the Blockfall page was opened, or the last game ended)',
  `gameStartTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the first piece came in, NULL until then (a game never started is deleted when the next one is made)',
  `gameEndTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when it ended, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Blockfall: every game played, for the leaderboard (src/assets/php/games/blockfall/blockfall.php). Others only see the totals on the leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-CasinoTransactions`
--

CREATE TABLE `HBHub-CasinoTransactions` (
  `transactionId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `transactionAmount` bigint NOT NULL COMMENT 'Chips added (positive) or taken (negative)',
  `transactionBalance` bigint NOT NULL COMMENT 'walletChips right after the change',
  `transactionReason` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'start (starting chips), dailyBonus, threeHourBonus, admin (added or taken by a site admin), or the game''s own, like bet and payout',
  `transactionGame` varchar(32) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'NULL for the casino''s own changes (start, dailyBonus, threeHourBonus, admin), otherwise the game, like blackjack',
  `transactionReference` bigint UNSIGNED DEFAULT NULL COMMENT 'The game''s id for what it was about, like the blackjack round, or for admin the userId of the site admin who did it',
  `transactionTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-CasinoWallets`
--

CREATE TABLE `HBHub-CasinoWallets` (
  `userId` int UNSIGNED NOT NULL,
  `walletChips` bigint NOT NULL COMMENT 'Only changed through hbHubCasinoChange() (src/assets/php/casino/wallet.php), which logs it in HBHub-CasinoTransactions',
  `walletDailyDay` date DEFAULT NULL COMMENT 'The casino day (Danish date, starting at 3 AM) the daily chips were last collected on, NULL if never',
  `walletDailyStreak` tinyint UNSIGNED NOT NULL DEFAULT '0' COMMENT 'The day (1-30) on the daily chips calendar collected on walletDailyDay, 0 if never (HBHUB_CASINO_DAILY_CALENDAR)',
  `walletBonusChips` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'What each 3-hour bonus gives on walletDailyDay: HBHUB_CASINO_BONUS_PERCENT of what the daily chips gave then',
  `walletBonusTimestamp` datetime DEFAULT NULL COMMENT 'UTC. When the next 3-hour bonus can be collected (only on walletDailyDay), NULL if the daily chips were never collected since it was added',
  `walletCreatedTimestamp` datetime NOT NULL COMMENT 'UTC',
  CONSTRAINT `chk_casinowallets_chips` CHECK (`walletChips` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChatAttachments`
--

CREATE TABLE `HBHub-ChatAttachments` (
  `attachmentId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who sent it, whose tickets it takes',
  `chatId` int UNSIGNED DEFAULT NULL COMMENT 'The chat it was sent in, NULL for a profile banner',
  `messageId` bigint UNSIGNED DEFAULT NULL COMMENT 'The message it was sent in (one message can have up to 10), NULL for a profile banner or if that message row is ever removed',
  `attachmentKey` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Random name of the file on disk, in attachments_path from the config',
  `attachmentName` varchar(255) DEFAULT NULL COMMENT 'The file name as sent (ending in .jxl when converted), NULL once the file is gone',
  `attachmentType` varchar(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Content-Type it is sent back with: a picture type, a video type (video/mp4, video/quicktime, video/webm), or application/octet-stream for any other file',
  `attachmentKind` tinyint UNSIGNED NOT NULL COMMENT '0 Picture, stored as sent\r\n1 Picture the browser converted to lossless JPEG XL\r\n2 Other file, stored zipped\r\n3 Video, or other file that zipping did not make smaller, stored as sent',
  `attachmentSize` bigint UNSIGNED NOT NULL COMMENT 'Bytes when downloaded (unzipped)',
  `attachmentStoredSize` bigint UNSIGNED NOT NULL COMMENT 'Bytes on disk, what attachments_max_total_bytes counts',
  `attachmentTickets` tinyint UNSIGNED NOT NULL COMMENT 'One per started 5 MB of attachmentSize',
  `attachmentStatus` tinyint UNSIGNED NOT NULL DEFAULT '0' COMMENT '0 The file is there and takes its tickets\r\n1 Deleted (with its message, from the attachments popup, or with its chat or account)\r\n2 Expired',
  `attachmentUploadedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `attachmentExpiresTimestamp` datetime NOT NULL COMMENT '90 days after upload, 3 days when it takes more than 5 tickets, 9999-12-31 23:59:59 for a profile banner (never)',
  `attachmentRemovedTimestamp` datetime DEFAULT NULL COMMENT 'When attachmentStatus stopped being 0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChatMembers`
--

CREATE TABLE `HBHub-ChatMembers` (
  `chatId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `memberRole` int UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Normal Member\r\n2 Group Admin\r\n3 Group Owner',
  `lastReadMessageId` int UNSIGNED DEFAULT NULL,
  `memberJoinedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `memberNickname` varchar(64) DEFAULT NULL COMMENT 'In a group, the name everyone in it sees them by instead of their username. Any member can give it (chat/index.php)',
  `memberGhostNickname` varchar(64) DEFAULT NULL COMMENT 'A nickname memberGhostNicknameBy gave them while ghost banned, which only that user sees (instead of memberNickname). NULL with memberGhostNicknameBy set: they took the nickname away, for themselves',
  `memberGhostNicknameBy` int UNSIGNED DEFAULT NULL COMMENT 'userId of the ghost-banned user who gave memberGhostNickname, NULL when nobody did',
  `memberMutedUntil` timestamp NULL DEFAULT NULL,
  `memberLastViewedTimestamp` datetime DEFAULT NULL COMMENT 'UTC, last time the member had the chat open and in view',
  `memberTypingTimestamp` datetime DEFAULT NULL COMMENT 'UTC, last time the member said they were typing a message in the chat, NULL once they stopped or sent it',
  `userAcknowledgedJoin` tinyint(1) NOT NULL DEFAULT '0' COMMENT '0 Message request, not accepted yet\r\n1 Accepted',
  `memberIsGhost` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 Invited by a ghost-banned user (a new chat or Add to chat), so they never see the chat until someone else invites them or they start a DM with that user'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Chats`
--

CREATE TABLE `HBHub-Chats` (
  `chatId` int UNSIGNED NOT NULL,
  `chatName` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `chatType` tinyint NOT NULL COMMENT '1 DM''s\r\n2 GDM''s',
  `chatStatus` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Active\r\n2 Deleted (everyone left, or a group admin deleted it)\r\n3 Deleted by a site admin (admin panel), at chatBannedTimestamp',
  `chatCreatedBy` int UNSIGNED NOT NULL COMMENT 'userId of who made it. 0 (the HB Hub System account) for a class chat',
  `chatSettings` json DEFAULT NULL,
  `chatIconAttachmentId` int UNSIGNED DEFAULT NULL,
  `chatCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `lastMessageTimestamp` datetime DEFAULT NULL,
  `chatBannedTimestamp` datetime DEFAULT NULL,
  `chatClassKey` varchar(16) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'Class chat: the school year the class started 1. year in and its field of study, like 2026-X. NULL for any other chat, and once a class chat is deleted'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChessChat`
--

CREATE TABLE `HBHub-ChessChat` (
  `chatMessageId` int UNSIGNED NOT NULL,
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who wrote it',
  `chatText` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `chatTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChessInvites`
--

CREATE TABLE `HBHub-ChessInvites` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who is invited',
  `invitedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The host who invited them, NULL once that account is gone',
  `inviteTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChessResults`
--

CREATE TABLE `HBHub-ChessResults` (
  `resultId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'The room it was played in, NULL once the room is gone',
  `roomType` tinyint UNSIGNED NOT NULL COMMENT 'The room''s type then: 1 Public, 2 Invite-only, 3 Code',
  `userId` int UNSIGNED NOT NULL,
  `opponentUserId` int UNSIGNED DEFAULT NULL COMMENT 'Who they played, NULL once that account is gone',
  `playerColour` char(1) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'w White, b Black',
  `playerResult` tinyint UNSIGNED NOT NULL COMMENT '0 Lost\r\n1 Draw\r\n2 Won',
  `resultReason` varchar(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'How it ended: checkmate, resign, time, abandoned, left, bothLeft (a loss for both), stalemate, repetition, fiftyMoves, material or agreement',
  `gameMoves` smallint UNSIGNED NOT NULL COMMENT 'Full moves played (White''s and Black''s count as one)',
  `gameClock` varchar(8) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The time control, like 10+0 (minutes + seconds per move), NULL without a clock',
  `resultLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was stored',
  `resultTimestamp` datetime NOT NULL COMMENT 'UTC, when the game ended'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChessRooms`
--

CREATE TABLE `HBHub-ChessRooms` (
  `roomId` int UNSIGNED NOT NULL,
  `roomName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `roomType` tinyint UNSIGNED NOT NULL COMMENT '1 Public (listed in the lobby)\r\n2 Invite-only (only invited users can join, also with the code)\r\n3 Code (anyone with the code can join)',
  `roomCode` char(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Join code: capital letters and digits, without 0 O 1 I L',
  `roomHostUserId` int UNSIGNED DEFAULT NULL,
  `roomPhase` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Waiting for a player\r\n2 Being played\r\n3 Over, both players still there (the same as in roomState)',
  `roomRevision` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Goes up on every change, so the game can tell when nothing changed since it last asked',
  `roomState` json NOT NULL COMMENT 'The game (src/assets/php/games/chess/game.php)',
  `roomCreatedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ChessSeats`
--

CREATE TABLE `HBHub-ChessSeats` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL COMMENT '1-2, the player''s seat in roomState (the colours are drawn when a game starts)',
  `seatJoinedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `seatLastSeenTimestamp` datetime NOT NULL COMMENT 'UTC, kept up to date while the game is open, to tell who is away'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-DeviceFingerprints`
--

CREATE TABLE `HBHub-DeviceFingerprints` (
  `fingerprintHash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'SHA-256 of what the browser and computer are like (assets/js/fingerprint.js)',
  `userId` int UNSIGNED NOT NULL,
  `fingerprintDevice` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Browser and system, like "Chrome on Windows" (never the whole user agent)',
  `fingerprintCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `fingerprintLastSeenTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Deleted 180 days after this'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Browser fingerprints the account was used with, to link one person''s accounts in the admin panel (src/assets/php/fingerprint.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-DoodleEntries`
--

CREATE TABLE `HBHub-DoodleEntries` (
  `entryId` int UNSIGNED NOT NULL,
  `roomId` int UNSIGNED NOT NULL,
  `gameNumber` smallint UNSIGNED NOT NULL COMMENT 'Which game in the room (roomState.gameCount when it started)',
  `chainNumber` tinyint UNSIGNED NOT NULL COMMENT '0-based: the chain, started by the player at that place in the game''s order',
  `stepNumber` tinyint UNSIGNED NOT NULL COMMENT '0-based step in the chain: even steps are written, odd steps are drawn',
  `userId` int UNSIGNED NOT NULL COMMENT 'Who wrote or drew it',
  `entryKind` tinyint UNSIGNED NOT NULL COMMENT '1 Text\r\n2 Drawing',
  `entryText` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'For a text',
  `entryDrawing` mediumtext CHARACTER SET ascii COLLATE ascii_bin COMMENT 'For a drawing: the strokes as JSON (src/assets/php/games/doodle/game.php, hbHubDoodleCleanDrawing())',
  `entryTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='What was written and drawn in Doodle Chain. Deleted when the room''s next game starts or the room is deleted';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-DoodleResults`
--

CREATE TABLE `HBHub-DoodleResults` (
  `resultId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'The room it was played in, NULL once the room is gone',
  `roomType` tinyint UNSIGNED NOT NULL COMMENT 'The room''s type then: 1 Public, 3 Code',
  `userId` int UNSIGNED NOT NULL,
  `playerLeft` tinyint UNSIGNED NOT NULL COMMENT '0 Still in the room when the chains were shown\r\n1 Left before the game was over',
  `playerEntries` tinyint UNSIGNED NOT NULL COMMENT 'Texts and drawings they handed in in the game',
  `gamePlayers` tinyint UNSIGNED NOT NULL COMMENT 'How many were dealt in (3-20)',
  `resultTimestamp` datetime NOT NULL COMMENT 'UTC, when the game ended'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Doodle Chain games played, one row per player per game (src/assets/php/games/doodle/results.php), for the admin panel';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-DoodleRooms`
--

CREATE TABLE `HBHub-DoodleRooms` (
  `roomId` int UNSIGNED NOT NULL,
  `roomName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `roomType` tinyint UNSIGNED NOT NULL COMMENT '1 Public (listed in the lobby)\r\n3 Code (anyone with the code can join)',
  `roomCode` char(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Join code: capital letters and digits, without 0 O 1 I L',
  `roomHostUserId` int UNSIGNED DEFAULT NULL,
  `roomPhase` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Waiting for players\r\n2 Being played\r\n3 Showing the chains (the same as in roomState)',
  `roomRevision` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Goes up on every change, so the game can tell when nothing changed since it last asked',
  `roomState` json NOT NULL COMMENT 'The game (src/assets/php/games/doodle/game.php). The texts and drawings are in HBHub-DoodleEntries',
  `roomCreatedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-DoodleSeats`
--

CREATE TABLE `HBHub-DoodleSeats` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL COMMENT '1-20, the player''s seat in roomState',
  `seatJoinedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `seatLastSeenTimestamp` datetime NOT NULL COMMENT 'UTC, kept up to date while the game is open, to tell who is away'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmChat`
--

CREATE TABLE `HBHub-FarmChat` (
  `chatMessageId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who wrote it',
  `chatText` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `chatTimestamp` datetime NOT NULL COMMENT 'UTC',
  `chatIsGhost` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 when they were ghost banned when they wrote it, so only they see it'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Growth out of hand''s chat, one for everyone who plays (src/assets/php/games/farm/chat.php). Deleted after 30 days';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmChatReads`
--

CREATE TABLE `HBHub-FarmChatReads` (
  `userId` int UNSIGNED NOT NULL,
  `readMessageId` int UNSIGNED NOT NULL COMMENT 'The newest chatMessageId in HBHub-FarmChat they have read, or that there was when they first opened the game. The message can be gone'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='How far each player has read in Growth out of hand''s chat, for the number on its button (src/assets/php/games/farm/chat.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmSaves`
--

CREATE TABLE `HBHub-FarmSaves` (
  `userId` int UNSIGNED NOT NULL,
  `saveState` json NOT NULL COMMENT 'The whole Unit 01 game: coins, tiles and crops, silo, what was bought, golden crops, playing time and when each thing was bought (hbHubFarmNewState() in src/assets/php/games/farm/farm.php)',
  `saveTab` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The random id of the browser tab playing it; saves from any other tab are turned away',
  `saveCoinsAllTime` bigint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: coins earned in all',
  `saveHeirlooms` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: Heirloom Seeds earned (0 until there is prestige)',
  `saveStartTimestamp` datetime NOT NULL COMMENT 'UTC, the first save',
  `saveUpdatedTimestamp` datetime NOT NULL COMMENT 'UTC, the last save',
  `saveRateCount` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Saves since saveRateTimestamp, so no more than HBHUB_FARM_SAVES_MAX are made in HBHUB_FARM_SAVES_SECONDS',
  `saveRateTimestamp` datetime DEFAULT NULL COMMENT 'UTC, the first save counted in saveRateCount'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Unit 01, the farming game: one save per user (src/assets/php/games/farm/farm.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmDevSaves`
--

CREATE TABLE `HBHub-FarmDevSaves` (
  `userId` int UNSIGNED NOT NULL,
  `saveState` json NOT NULL COMMENT 'As in HBHub-FarmSaves, and so are the rest',
  `saveTab` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `saveCoinsAllTime` bigint UNSIGNED NOT NULL DEFAULT 0,
  `saveHeirlooms` int UNSIGNED NOT NULL DEFAULT 0,
  `saveStartTimestamp` datetime NOT NULL COMMENT 'UTC, the first save',
  `saveUpdatedTimestamp` datetime NOT NULL COMMENT 'UTC, the last save',
  `saveRateCount` smallint UNSIGNED NOT NULL DEFAULT 0,
  `saveRateTimestamp` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Unit 01 on the test sites only (dev and dev2, which share it), so test games never reach HBHub-FarmSaves (hbHubFarmSavesTable() in src/assets/php/games/farm/farm.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmSlots`
--

CREATE TABLE `HBHub-FarmSlots` (
  `userId` int UNSIGNED NOT NULL,
  `slotIsTest` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 for the farms on the test sites (HBHub-FarmDevSaves)',
  `slotNumber` tinyint UNSIGNED NOT NULL COMMENT '1 to 5 (HBHUB_FARM_SLOTS)',
  `slotState` json NOT NULL COMMENT 'The whole game as it was then, as saveState in HBHub-FarmSaves, with what was in the player''s offers put back',
  `slotSavedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Growth out of hand''s save slots: copies of the farm the player made with Save in the menu (src/assets/php/games/farm/slots.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmCollections`
--

CREATE TABLE `HBHub-FarmCollections` (
  `userId` int UNSIGNED NOT NULL,
  `collectionIsTest` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 for the farms on the test sites (HBHub-FarmDevSaves)',
  `collectionStickers` json NOT NULL COMMENT 'Every sticker they have had on any of their farms: ["corn.tasty", ...]. Only ever added to',
  `collectionParts` json NOT NULL COMMENT 'The parts of the book they know about besides the crops: ["genes", ...]',
  `collectionBook` char(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Which stickers there were when the save slots were last looked through (hbHubFarmBookId())'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Growth out of hand''s Global Collection: the stickers of all the player''s farms, kept when a farm or slot is gone (src/assets/php/games/farm/collection.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FarmTrades`
--

CREATE TABLE `HBHub-FarmTrades` (
  `tradeId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who made the offer',
  `tradeToUserId` int UNSIGNED DEFAULT NULL COMMENT 'The only one who can take it, NULL for anyone',
  `tradeIsTest` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 for the farms on the test sites (HBHub-FarmDevSaves)',
  `tradeGives` json NOT NULL COMMENT 'What the maker gives, already taken out of their farm: {"silo.corn": 20}, the list in saveState and the id',
  `tradeWants` json NOT NULL COMMENT 'What they want for it, the same way',
  `tradeCoins` bigint NOT NULL COMMENT 'What makes both sides worth the same: coins the maker gets on top, or under 0 what they have paid',
  `tradeTimestamp` datetime NOT NULL COMMENT 'UTC. It is over 48 hours later',
  `tradeTakerId` int UNSIGNED DEFAULT NULL COMMENT 'Who took it',
  `tradeTakenTimestamp` datetime DEFAULT NULL COMMENT 'UTC, NULL while it can be taken. The row is deleted when the maker''s farm has got what is theirs'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Offers in Growth out of hand, from one player to others (src/assets/php/games/farm/trade.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Feedback`
--

CREATE TABLE `HBHub-Feedback` (
  `feedbackId` int UNSIGNED NOT NULL,
  `feedbackUserId` int UNSIGNED DEFAULT NULL COMMENT 'Who sent it, NULL once that account is gone',
  `feedbackContent` varchar(2000) NOT NULL COMMENT 'As it was typed',
  `feedbackPage` varchar(255) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The path of the page it was sent from (no query), NULL when not known',
  `feedbackFromDev` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 when it was sent from the dev site (dev branch), 2 from dev2 (farming-game branch), 0 from the live one (HBHUB_DEV_SITES in src/assets/php/devSite.php)',
  `feedbackDoneByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who marked it as done',
  `feedbackDoneTimestamp` datetime DEFAULT NULL COMMENT 'NULL while it is new',
  `feedbackSeenByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who marked it as seen (looked at, but not done yet)',
  `feedbackSeenTimestamp` datetime DEFAULT NULL COMMENT 'When an admin marked it as seen (Mark as seen, or Mark everything as seen on the Overview). Only feedback that is neither seen nor done is new (counted in the admin panel''s Needs a look and on Admin in the side bar)',
  `feedbackFolderId` int UNSIGNED DEFAULT NULL COMMENT 'The folder it is in (HBHub-FeedbackFolders), NULL for right under Feedback, where new feedback lands',
  `feedbackProgressUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin working on it',
  `feedbackProgressTimestamp` datetime DEFAULT NULL COMMENT 'When that admin got it. In progress only while it is seen, not done, and this is not older than feedbackSeenTimestamp (HBHUB_FEEDBACK_PROGRESS_SQL)',
  `feedbackCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Feedback sent from the Feedback button in the side bar, read on the admin panel (src/assets/php/feedback.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-FeedbackFolders`
--

CREATE TABLE `HBHub-FeedbackFolders` (
  `folderId` int UNSIGNED NOT NULL,
  `folderParentId` int UNSIGNED DEFAULT NULL COMMENT 'The folder it is in, NULL at the top (right under Feedback). Deleting that one deletes this one too',
  `folderName` varchar(60) NOT NULL COMMENT 'Not used twice in the same folder, whatever the capitals (checked by feedbackFolders.php)',
  `folderCreatedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who made it',
  `folderCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='The site admins'' folders for the feedback, shared by all of them (src/assets/php/feedbackFolders.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-GifCache`
--

CREATE TABLE `HBHub-GifCache` (
  `gifCacheKey` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'SHA-256 of the cleaned search, or the empty string for trending',
  `gifCacheGifs` json NOT NULL COMMENT 'The GIFs /chat/gifs sends: [{id, title, preview, width, height}]',
  `gifCacheExpiresTimestamp` datetime NOT NULL COMMENT 'UTC, 15 minutes after Giphy was asked'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Giphy answers kept for 15 minutes to save API calls (src/assets/php/giphy.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-GiphyCalls`
--

CREATE TABLE `HBHub-GiphyCalls` (
  `giphyCallHour` datetime NOT NULL COMMENT 'The start of the hour, by the database''s own clock (NOW()). Deleted after HBHUB_GIPHY_CALLS_KEEP_DAYS',
  `giphyCallCount` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Requests sent to Giphy that hour (searches and trending, not the ones answered from HBHub-GifCache)',
  `giphyCallLimitedCount` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many of giphyCallCount Giphy answered with 429 (too many calls)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Requests to Giphy''s API per hour, only counts and never who or what (src/assets/php/giphy.php), for the admin panel''s Overview';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-LoginDevices`
--

CREATE TABLE `HBHub-LoginDevices` (
  `deviceTokenHash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'SHA-256 of the hbHubDevice cookie',
  `userId` int UNSIGNED NOT NULL,
  `deviceFailedLoginCount` smallint UNSIGNED NOT NULL DEFAULT '0',
  `deviceLockedTimestamp` datetime DEFAULT NULL,
  `deviceCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `deviceLastUsedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Last login from it, a known device for 180 days after'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Browsers that have logged in to the account, with their own login lock (src/assets/php/loginLimit.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MatadorChat`
--

CREATE TABLE `HBHub-MatadorChat` (
  `chatMessageId` int UNSIGNED NOT NULL,
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who wrote it',
  `chatText` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `chatTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MatadorInvites`
--

CREATE TABLE `HBHub-MatadorInvites` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who is invited',
  `invitedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The host who invited them, NULL for their own seat kept after they left, or once that account is gone',
  `inviteSeat` tinyint UNSIGNED DEFAULT NULL COMMENT 'The seat kept for them in a game that has started, NULL for an invite before it starts',
  `inviteTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MatadorResults`
--

CREATE TABLE `HBHub-MatadorResults` (
  `resultId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'The room it was played in, NULL once the room is gone',
  `roomType` tinyint UNSIGNED NOT NULL COMMENT 'The room''s type then: 1 Public, 2 Invite-only, 3 Code',
  `userId` int UNSIGNED NOT NULL COMMENT 'Who played the seat at the end (who took it over, when the host gave it away), or who left it',
  `seatNumber` tinyint UNSIGNED NOT NULL,
  `playersInGame` tinyint UNSIGNED NOT NULL COMMENT 'How many players the game had, this one included',
  `playerWon` tinyint(1) NOT NULL COMMENT '1 for the winner, 0 for everyone who went bankrupt or left',
  `playerLeft` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 when they left the game while it was played and not paused (a loss, stored when they left)',
  `gameRounds` smallint UNSIGNED NOT NULL COMMENT 'The round the game was won in, or they left in',
  `resultLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was stored',
  `resultTimestamp` datetime NOT NULL COMMENT 'UTC, when the game was won, or they left it'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MatadorRooms`
--

CREATE TABLE `HBHub-MatadorRooms` (
  `roomId` int UNSIGNED NOT NULL,
  `roomName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `roomType` tinyint UNSIGNED NOT NULL COMMENT '1 Public (listed in the lobby)\r\n2 Invite-only (only invited users can join, also with the code)\r\n3 Code (anyone with the code can join)',
  `roomCode` char(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Join code: capital letters and digits, without 0 O 1 I L',
  `roomHostUserId` int UNSIGNED DEFAULT NULL,
  `roomOwnerUserId` int UNSIGNED DEFAULT NULL COMMENT 'Who opened the game: it''s saved in their slot in HBHub-MatadorSaves',
  `roomPhase` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Waiting for players\r\n2 A saved game waiting for its players\r\n3 Being played\r\n4 Won (the same as in roomState)',
  `roomRevision` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Goes up on every change, so the game can tell when nothing changed since it last asked',
  `roomState` json NOT NULL COMMENT 'The game (src/assets/php/games/matador/game.php). Never sent to players as it is, as it has the order of the cards',
  `roomCreatedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MatadorSaves`
--

CREATE TABLE `HBHub-MatadorSaves` (
  `userId` int UNSIGNED NOT NULL COMMENT 'Whose save slot: one saved game per user',
  `saveName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `saveState` json NOT NULL COMMENT 'The game as roomState had it',
  `saveSummary` json NOT NULL COMMENT 'The players and the round, for the Matador page',
  `saveRoomId` int UNSIGNED DEFAULT NULL COMMENT 'The room playing it right now, which saves to it after every change. NULL when nobody is',
  `saveTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MatadorSeats`
--

CREATE TABLE `HBHub-MatadorSeats` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL COMMENT '1-4, the player''s seat in roomState (the turn order is drawn when the game starts)',
  `seatJoinedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `seatLastSeenTimestamp` datetime NOT NULL COMMENT 'UTC, kept up to date while the game is open, to tell who is away'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MessageReactions`
--

CREATE TABLE `HBHub-MessageReactions` (
  `reactionId` bigint UNSIGNED NOT NULL,
  `messageId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who reacted',
  `reactionEmoji` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT 'One emoji, like 👍. Compared exactly (_bin), so 👍 and 👍🏽 are two different reactions',
  `reactionTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reactionIsGhost` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 Made while the user was ghost banned, so only they see it'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Emoji reactions under chat messages (chat/index.php). Taking one back deletes its row';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Messages`
--

CREATE TABLE `HBHub-Messages` (
  `messageId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `chatId` int UNSIGNED NOT NULL,
  `messageContent` varchar(2500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `messageSentTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `messageDeletedTimestamp` datetime DEFAULT NULL COMMENT 'When it was deleted. 3 days later its messageContent and messageGhostContent are emptied (chatDeletedMessagesSweep()), the row stays',
  `messageDeletedByAdmin` tinyint(1) NOT NULL DEFAULT '0' COMMENT '0 Deleted by the sender (or not deleted)\r\n1 Deleted by a group admin\r\n2 Deleted by a site admin (admin panel)',
  `messageIsEdited` tinyint NOT NULL DEFAULT '0',
  `messageReplyToId` bigint UNSIGNED DEFAULT NULL COMMENT 'The message it replies to. On a pin or unpin notice (messageEventType 13 and 14), the message that was pinned or unpinned',
  `messageEvent` tinyint(1) NOT NULL DEFAULT '0' COMMENT '0 A normal message\r\n1 A notice about a change in the chat, made by userId (messageEventType says which)',
  `messageEventType` tinyint UNSIGNED DEFAULT NULL COMMENT 'NULL for a normal message\r\n1 Renamed the group (messageContent is the new name, NULL when taken away)\r\n2 Changed the group icon\r\n3 Removed the group icon\r\n4 Changed the background\r\n5 Reset the background\r\n6 Made messageEventUserId a group admin\r\n7 Removed messageEventUserId as group admin\r\n8 Kicked messageEventUserId\r\n9 Joined the group\r\n10 Left the chat\r\n11 Added messageEventUserId to the group\r\n12 Became the group owner when the owner left\r\n13 Pinned the message messageReplyToId\r\n14 Unpinned the message messageReplyToId\r\n15 Changed the nickname of messageEventUserId in a group (messageContent is the new nickname, NULL when taken away)\r\n100 +one of these: the same change made by a site admin from the admin panel (101 renamed the group), the notice says "A site admin"',
  `messageEventUserId` int UNSIGNED DEFAULT NULL COMMENT 'Who the notice is about (messageEventType 6, 7, 8, 11 and 12)',
  `messageIsGhost` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 Sent while the user was ghost banned, so only they (and site admins) see it',
  `messageGhostContent` varchar(2500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'An edit made while ghost banned to a message everyone sees: shown only to the sender, NULL otherwise',
  `messagePinnedTimestamp` datetime DEFAULT NULL COMMENT 'When it was pinned to the chat, NULL while it isn''t pinned (unpinning sets it back)',
  `messagePinnedBy` int UNSIGNED DEFAULT NULL COMMENT 'Who pinned it, NULL while it isn''t pinned',
  `messagePinIsGhost` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 Pinned while messagePinnedBy was ghost banned, so only they (and site admins) see it pinned'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Notifications`
--

CREATE TABLE `HBHub-Notifications` (
  `notificationId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who gets the notification',
  `notificationType` varchar(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'section.kind, like chat.kicked (src/assets/php/notificationTypes/ lists them)',
  `notificationByUserId` int UNSIGNED DEFAULT NULL COMMENT 'Who did it, NULL when nobody did (like a game result)',
  `notificationData` json DEFAULT NULL COMMENT 'What the kind needs to say what happened, like {"chatId": 5, "chatName": "Gamers"}',
  `notificationCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `notificationReadTimestamp` datetime DEFAULT NULL COMMENT 'NULL until the user opens the notifications'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-WordleGames`
--

CREATE TABLE `HBHub-WordleGames` (
  `userId` int UNSIGNED NOT NULL,
  `gameLanguage` char(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'en English, da Danish',
  `gameDate` date NOT NULL COMMENT 'The day of the word, in Danish time',
  `gameGuesses` varchar(35) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT 'The guesses so far, oldest first and lowercase, like crane,slate (up to 6 words of 5 letters)',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing (counted as lost once its day is over)\r\n1 Won\r\n2 Lost',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was started',
  `gameStartTimestamp` datetime NOT NULL COMMENT 'UTC, the first guess',
  `gameEndTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when it was won or lost, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-WordleWords`
--

CREATE TABLE `HBHub-WordleWords` (
  `wordLanguage` char(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'en English, da Danish',
  `wordDate` date NOT NULL COMMENT 'The day, in Danish time',
  `wordText` varchar(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT 'The word everyone guesses that day, lowercase, from src/assets/php/games/wordle/words/<language>-answers.txt'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-WordleRandomGames`
--

CREATE TABLE `HBHub-WordleRandomGames` (
  `userId` int UNSIGNED NOT NULL,
  `gameLanguage` char(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'en English, da Danish',
  `gameWord` varchar(5) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT 'The word, lowercase, picked at random just for this user from src/assets/php/games/wordle/words/<language>-answers.txt',
  `gameGuesses` varchar(35) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL COMMENT 'The guesses so far, oldest first and lowercase, like crane,slate (up to 6 words of 5 letters)',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing\r\n1 Won\r\n2 Lost',
  `gameStartTimestamp` datetime NOT NULL COMMENT 'UTC, when the word was picked',
  `gameEndTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when it was won or lost, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Wordle random words: each user''s current (or last) random word per language, written over by the next one. Not counted in stats (src/assets/php/games/wordle/wordle.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinesweeperGames`
--

CREATE TABLE `HBHub-MinesweeperGames` (
  `gameId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `gameSize` tinyint UNSIGNED NOT NULL COMMENT 'Squares on each side: 9 Easy (10 mines), 16 Medium (40), 30 Hard (160)',
  `gameCells` varchar(900) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, one character per square, row by row: 0 hidden, 1 opened, 2 mine. Empty once the game is over',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing\r\n1 Won\r\n2 Lost (opened a mine)\r\n3 Left (started another game first)\r\n4 Too fast (won faster than a person can click, so not counted: the anticheat)\r\n5 Scripted (the game saw a click on the board made by code, like from the console, and stopped)',
  `gameMs` int UNSIGNED DEFAULT NULL COMMENT 'How long a won (or too fast) game took, in ms, from the first click to the one that won. NULL for the rest',
  `gameClicksNeeded` smallint UNSIGNED DEFAULT NULL COMMENT 'The fewest clicks the board could be won in (its 3BV), for the anticheat. Set for won and too fast games, NULL for the rest',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was started',
  `gameStartTimestamp` datetime(3) NOT NULL COMMENT 'UTC, the first click',
  `gameEndTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when it was won, lost or left, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Minesweeper: every game played, for the leaderboard (src/assets/php/games/minesweeper/minesweeper.php). Others only see the totals on the leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-SudokuGames`
--

CREATE TABLE `HBHub-SudokuGames` (
  `gameId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `gameLevel` tinyint UNSIGNED NOT NULL COMMENT '1 Easy\r\n2 Medium\r\n3 Hard\r\n4 Expert',
  `gamePuzzle` varchar(81) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the puzzle: one digit per square, row by row, 0 for empty. Empty once the game is over',
  `gameSolution` varchar(81) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the answer, like gamePuzzle. Never sent to the player. Empty once the game is over',
  `gameHints` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many hints were used',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing\r\n1 Solved (without a hint: on the leaderboard)\r\n2 Solved with hints (not on the leaderboard)\r\n3 Left (started another game first)\r\n4 Too fast (solved faster than a person can fill in the board, so not counted: the anticheat)',
  `gameMs` int UNSIGNED DEFAULT NULL COMMENT 'How long a solved (or too fast) game took, in ms, without its pauses. NULL for the rest',
  `gamePausedMs` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How long it has been paused in all, in ms, not counting the pause it''s in now',
  `gamePausedTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the pause it''s in now started (Pause, or the player left the page), NULL while the clock runs',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was started',
  `gameStartTimestamp` datetime(3) NOT NULL COMMENT 'UTC, when it started',
  `gameEndTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when it was solved or left, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Sudoku: every game played, for the leaderboard (src/assets/php/games/sudoku/sudoku.php). Others only see the totals on the leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-ColorConnectGames`
--

CREATE TABLE `HBHub-ColorConnectGames` (
  `gameId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `gameLevel` tinyint UNSIGNED NOT NULL COMMENT '1 Easy (5x5)
2 Medium (7x7)
3 Hard (9x9)
4 Expert (12x12)',
  `gamePuzzle` varchar(144) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the puzzle: one character per square, row by row, . for empty and a, b, c... for the dots of each colour (two each). Empty once the game is over',
  `gameSolution` varchar(600) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the lines the puzzle was made from, for hints: each colour''s squares joined by commas, the colours joined by semicolons. Never sent whole to the player. Empty once the game is over',
  `gameHints` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many hints were used',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing
1 Solved (without a hint: on the leaderboard)
2 Solved with hints (not on the leaderboard)
3 Left (started another game first)
4 Too fast (solved faster than a person can draw the lines, so not counted: the anticheat)',
  `gameMs` int UNSIGNED DEFAULT NULL COMMENT 'How long a solved (or too fast) game took, in ms, without its pauses. NULL for the rest',
  `gamePausedMs` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How long it has been paused in all, in ms, not counting the pause it''s in now',
  `gamePausedTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the pause it''s in now started (Pause, or the player left the page), NULL while the clock runs',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was started',
  `gameStartTimestamp` datetime(3) NOT NULL COMMENT 'UTC, when it started',
  `gameEndTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when it was solved or left, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Color Connect: every game played, for the leaderboard (src/assets/php/games/colorConnect/colorConnect.php). Others only see the totals on the leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-SnakeGames`
--

CREATE TABLE `HBHub-SnakeGames` (
  `gameId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `gameSpeed` tinyint UNSIGNED DEFAULT NULL COMMENT '1 Slow (160 ms a step)\r\n2 Normal (120 ms)\r\n3 Fast (85 ms)\r\nNULL until it starts',
  `gameSecret` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the random secret the apples are placed from (the page only gets the next few). Empty once the game is over',
  `gameSnake` varchar(480) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'While playing, the server''s copy of the snake: its squares (row * 20 + column) as two hex digits each, head first. Empty once the game is over',
  `gameDir` char(1) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The way the last step went: u, d, l or r',
  `gameApple` tinyint UNSIGNED NOT NULL COMMENT 'The square the apple is on (row * 20 + column), 255 once the snake fills the board',
  `gameSteps` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Squares the snake has moved, as far as the server has played it',
  `gameScore` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Apples eaten, as the server counted them',
  `gamePauses` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many times it was paused (more than 10 and it doesn''t count)',
  `gamePausedMs` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How long it has been paused in all, in ms, not counting the pause it''s in now',
  `gamePausedTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the pause it''s in now started, NULL while the clock runs',
  `gameMs` int UNSIGNED DEFAULT NULL COMMENT 'How long it was played, in ms, without its pauses. Set when it ends with a report (not when it''s left or scripted)',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing (or ready to start, while gameStartTimestamp is NULL)\r\n1 Finished (crashed or filled the board: on the leaderboard)\r\n2 Left (started another game first)\r\n3 Scripted (a key press or swipe came from code)\r\n4 Out of time (the steps didn''t keep time with the server''s clock)\r\n5 Bad moves (a step the server''s copy couldn''t make)\r\n6 Too many pauses\r\n3-6 are the anticheat, and only count as played',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was made',
  `gameCreatedTimestamp` datetime(3) NOT NULL COMMENT 'UTC, when it was made (the Snake page was opened, or the last game ended)',
  `gameStartTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the snake started moving, NULL until then (a game never started is deleted when the next one is made)',
  `gameEndTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when it ended, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Snake: every game played, for the leaderboard (src/assets/php/games/snake/snake.php). Others only see the totals on the leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-SlopeGames`
--

CREATE TABLE `HBHub-SlopeGames` (
  `gameId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `gameScore` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'The score the page sent when the ball died (the game''s own, which the server can''t check), 0 while playing',
  `gameMs` int UNSIGNED DEFAULT NULL COMMENT 'ms from gameCreatedTimestamp to the score coming in (the game, and the menus before it). NULL while playing',
  `gameLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was made',
  `gameResult` tinyint UNSIGNED NOT NULL COMMENT '0 Playing (made, waiting for the ball to die)
1 Finished (on the leaderboard)
2 Too fast (more points than the time allows, or sent too soon: counts as played only)',
  `gameCreatedTimestamp` datetime(3) NOT NULL COMMENT 'UTC, when it was made (the Slope page was opened, or the last game ended)',
  `gameEndTimestamp` datetime(3) DEFAULT NULL COMMENT 'UTC, when the score came in, NULL while playing'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Slope: every game played, for the leaderboard (src/assets/php/games/slope/slope.php). Others only see the totals on the leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerAnomalyTimes`
--

CREATE TABLE `HBHub-MinerAnomalyTimes` (
  `timeUserId` int UNSIGNED NOT NULL,
  `timeAnomaly` varchar(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The Anomaly, or stack of them joined with +, as in contributionAnomaly (the longest stack key is 93)',
  `timeWeek` int UNSIGNED NOT NULL DEFAULT 0 COMMENT '0 for every run of it; otherwise the week (hbHubMinerWeek()) it was finished in as that week''s weekly Anomaly',
  `timeLevel` smallint UNSIGNED NOT NULL DEFAULT 1 COMMENT 'The highest Anomaly level finished (1 for Tier III and before levels); timeBest is the best time at it',
  `timeBest` int UNSIGNED NOT NULL COMMENT 'The fastest run at timeLevel, in ms',
  `timeDone` int UNSIGNED NOT NULL DEFAULT 1 COMMENT 'How many times it was finished',
  `timeUpdatedTimestamp` datetime NOT NULL COMMENT 'UTC, the last time it was finished'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Ore Mining Inc.: best Anomaly times for the leaderboard and the weekly Anomaly (src/assets/php/games/spaceOreMiner/engine.php). Shown to everyone in the game''s leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerContributions`
--

CREATE TABLE `HBHub-MinerContributions` (
  `contributionId` bigint UNSIGNED NOT NULL,
  `contributionEngineId` int UNSIGNED NOT NULL COMMENT 'The Cosmic Engine it went to',
  `contributionUserId` int UNSIGNED NOT NULL COMMENT 'Who gave it. Kept when the account is deleted (it then shows as Deleted User), as the parts are part of the Engine',
  `contributionStage` tinyint UNSIGNED NOT NULL COMMENT 'The stage being built when it was given (1 for the first)',
  `contributionParts` int UNSIGNED NOT NULL COMMENT 'Engine Parts given',
  `contributionSource` tinyint UNSIGNED NOT NULL COMMENT '1 Ore\r\n2 Strange Matter\r\n3 Engine Shifts\r\n4 Anomalies (HBHUB_MINER_ENGINE_SOURCE_*)',
  `contributionAnomaly` varchar(128) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The Anomaly (or stack of them, the longest key 93 characters) it was for, with contributionSource 4',
  `contributionMs` int UNSIGNED DEFAULT NULL COMMENT 'How long the Anomaly took, in ms (the fastest, if the save had more than one), with contributionSource 4. For the time locks',
  `contributionTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Ore Mining Inc.: Engine Parts given to the Cosmic Engine, one row per kind per save (src/assets/php/games/spaceOreMiner/engine.php). Shown to everyone in the game and on its leaderboard';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerBrowserCrashes`
--

CREATE TABLE `HBHub-MinerBrowserCrashes` (
  `browserCrashId` int UNSIGNED NOT NULL,
  `browserCrashReason` varchar(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'oom, unresponsive or unknown, HBHUB_MINER_BROWSER_CRASH_REASONS',
  `browserCrashUserAgent` varchar(255) DEFAULT NULL COMMENT 'The browser''s user agent, as it wrote it in the report',
  `browserCrashHappenedTimestamp` datetime NOT NULL COMMENT 'When the tab died, by the report''s age',
  `browserCrashCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When it got here. Deleted after HBHUB_MINER_CRASH_KEEP_DAYS'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Ore Mining Inc. tabs the browser itself said crashed. Not tied to anyone on purpose, see src/games/spaceOreMiner/browserCrash.php';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerCrashReports`
--

CREATE TABLE `HBHub-MinerCrashReports` (
  `crashReportId` int UNSIGNED NOT NULL,
  `crashReportUserId` int UNSIGNED NOT NULL COMMENT 'Who sent it (deleted with the account)',
  `crashReportKind` varchar(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'hang (the page froze) or closed (it went away while being looked at), HBHUB_MINER_CRASH_KINDS',
  `crashReportData` json NOT NULL COMMENT 'What the page wrote down while it ran: what it was doing, the last things that happened, memory used, the save (see src/assets/php/games/spaceOreMiner/crashReports.php)',
  `crashReportUserAgent` varchar(255) DEFAULT NULL COMMENT 'The browser''s user agent, as it sent the report',
  `crashReportSeenByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who marked it as seen',
  `crashReportSeenTimestamp` datetime DEFAULT NULL COMMENT 'NULL while it is new (counted in the admin panel''s Needs a look)',
  `crashReportCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Deleted after HBHUB_MINER_CRASH_KEEP_DAYS'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Ore Mining Inc. crash reports, only sent when the player says yes, read on the admin panel (src/admin/crashes.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerEngines`
--

CREATE TABLE `HBHub-MinerEngines` (
  `engineId` int UNSIGNED NOT NULL,
  `engineNumber` smallint UNSIGNED NOT NULL COMMENT 'Cosmic Engine #1, #2, ...',
  `engineStage` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many stages are done (their perks work for everyone)',
  `engineStageParts` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Engine Parts in the stage being built',
  `engineParts` bigint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Engine Parts ever given to it',
  `engineStageCosts` json DEFAULT NULL COMMENT 'Costs set in the admin panel, {"stage": parts}; the rest are the ones in HBHUB_MINER_ENGINE_STAGES',
  `engineStageFinished` json DEFAULT NULL COMMENT 'When each stage was done, {"stage": "Y-m-d H:i:s"} in UTC',
  `engineCountdownTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when the last stage (Ignition) has to be full by',
  `engineStartedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `engineIgnitedTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when it was finished',
  `engineLockCheckedTimestamp` datetime DEFAULT NULL COMMENT 'UTC, when the lock of a full stage was last checked without a gift (hbHubMinerEngineRecheck())'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Ore Mining Inc.: the Cosmic Engine the whole site builds together, the newest row being built (src/assets/php/games/spaceOreMiner/engine.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerSaves`
--

CREATE TABLE `HBHub-MinerSaves` (
  `userId` int UNSIGNED NOT NULL,
  `saveState` json NOT NULL COMMENT 'The whole Ore Mining Inc. game: ore, buildings, upgrades, Dark Matter, Antimatter, Strange Matter, skills, comets, achievements (hbHubMinerNewState() in src/assets/php/games/spaceOreMiner/miner.php)',
  `saveTab` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The random id of the browser tab playing it; saves from any other tab are turned away',
  `saveOreAllTime` double NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: ore mined ever, in every galaxy',
  `saveOrePerSecond` double NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: ore per second at the last save, without comets',
  `saveDarkMatter` double NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: Dark Matter earned in this universe (since the last Big Crunch). A double, as it can grow past what an int holds',
  `saveAntimatter` double NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: Antimatter earned in this multiverse (since the last Big Rip). A double, like saveDarkMatter',
  `saveStrangeMatter` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: Strange Matter ever earned',
  `saveWarps` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: Warp Jumps made',
  `saveClicks` bigint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: clicks on the asteroid ever',
  `saveAchievements` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard: achievements done',
  `saveSkills` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard''s Rising tab: skills learned in the skill tree',
  `saveBounces` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the leaderboard''s Big Bounces tab and the x by the name: Big Bounces made',
  `saveBounceBest` bigint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'For the Big Bounces tab: the fastest bounce after the first, in ms (0 = none yet)',
  `saveStartTimestamp` datetime NOT NULL COMMENT 'UTC, the first save',
  `saveUpdatedTimestamp` datetime NOT NULL COMMENT 'UTC, the last save',
  `saveRateCount` smallint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Saves since saveRateTimestamp, so no more than HBHUB_MINER_SAVES_MAX are made in HBHUB_MINER_SAVES_SECONDS',
  `saveRateTimestamp` datetime DEFAULT NULL COMMENT 'UTC, the first save counted in saveRateCount'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-MinerDevSaves`
--

CREATE TABLE `HBHub-MinerDevSaves` (
  `userId` int UNSIGNED NOT NULL,
  `saveState` json NOT NULL COMMENT 'The dev site''s copy of the game, the same shape as saveState in HBHub-MinerSaves',
  `saveTab` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'As in HBHub-MinerSaves',
  `saveOreAllTime` double NOT NULL DEFAULT 0 COMMENT 'For the dev site''s leaderboard, as in HBHub-MinerSaves (and the rest of these numbers)',
  `saveOrePerSecond` double NOT NULL DEFAULT 0,
  `saveDarkMatter` double NOT NULL DEFAULT 0,
  `saveAntimatter` double NOT NULL DEFAULT 0,
  `saveStrangeMatter` int UNSIGNED NOT NULL DEFAULT 0,
  `saveWarps` int UNSIGNED NOT NULL DEFAULT 0,
  `saveClicks` bigint UNSIGNED NOT NULL DEFAULT 0,
  `saveAchievements` smallint UNSIGNED NOT NULL DEFAULT 0,
  `saveSkills` tinyint UNSIGNED NOT NULL DEFAULT 0,
  `saveBounces` smallint UNSIGNED NOT NULL DEFAULT 0,
  `saveBounceBest` bigint UNSIGNED NOT NULL DEFAULT 0,
  `saveStartTimestamp` datetime NOT NULL COMMENT 'UTC, when it was copied (or the first save, for a new game)',
  `saveUpdatedTimestamp` datetime NOT NULL COMMENT 'UTC, the last save',
  `saveRateCount` smallint UNSIGNED NOT NULL DEFAULT 0,
  `saveRateTimestamp` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Ore Mining Inc. on the dev site only (dev.noahgajnielsen.dk): a copy of each player''s save, made the first time they open the game there, so testing never changes the real save in HBHub-MinerSaves (hbHubMinerSavesTable() in src/assets/php/games/spaceOreMiner/miner.php)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-PageSources`
--

CREATE TABLE `HBHub-PageSources` (
  `viewDate` date NOT NULL COMMENT 'The day, by the database''s own clock (CURDATE()). Deleted after HBHUB_PAGE_VIEWS_KEEP_DAYS',
  `viewSource` varchar(64) NOT NULL COMMENT 'The address''s ?utm_source=, or else the other site''s domain from the Referer header (hbHubPageViewSource()), lower case and cut to HBHUB_PAGE_VIEWS_SOURCE_MAX characters',
  `viewPath` varchar(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The page''s clean path without the query, as in HBHub-PageViews',
  `viewCount` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Times it was opened from that source that day',
  `viewGuestCount` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many of viewCount weren''t logged in'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='How many times each page was opened from a link (?utm_source= or another site) each day, only counts and never who (src/assets/php/pageViews.php), for the admin panel''s Overview';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-PageViews`
--

CREATE TABLE `HBHub-PageViews` (
  `viewDate` date NOT NULL COMMENT 'The day, by the database''s own clock (CURDATE()). Deleted after HBHUB_PAGE_VIEWS_KEEP_DAYS',
  `viewPath` varchar(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The page''s clean path without the query, like /chat/ or /games/chess',
  `viewCount` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Times it was opened that day',
  `viewGuestCount` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'How many of viewCount weren''t logged in'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='How many times each page was opened each day, only counts and never who (src/assets/php/pageViews.php), for the admin panel''s Overview';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-PengebySaves`
--

CREATE TABLE `HBHub-PengebySaves` (
  `userId` int UNSIGNED NOT NULL,
  `saveUser` json NOT NULL COMMENT 'The game''s own save, exactly as Pengeby kept it in localStorage (pengeby-user): the character''s name and looks, wallet, inventory and where it stands in the house, wishlist, which places were visited and the family game''s names (the user object in assets/games/pengebyGame/.../js/game.js)',
  `saveCreatedTimestamp` datetime NOT NULL COMMENT 'UTC, the first save',
  `saveUpdatedTimestamp` datetime NOT NULL COMMENT 'UTC, the last save'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Pengeby''s character, one per user, so it follows the account instead of the browser (src/games/pengeby/save.php, assets/js/pengebyFrame.js)';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-RouletteBets`
--

CREATE TABLE `HBHub-RouletteBets` (
  `userId` int UNSIGNED NOT NULL,
  `betRound` bigint UNSIGNED NOT NULL COMMENT 'tableRound in HBHub-RouletteTable the bets are on. Every row goes when that round is spun',
  `betBets` json NOT NULL COMMENT 'Every bet and its chips, like {"17": 10, "red": 50}, the same as spinBets in HBHub-RouletteSpins',
  `betWagered` bigint UNSIGNED NOT NULL COMMENT 'Every bet together. Not taken from the chips until the wheel spins',
  `betReady` tinyint(1) NOT NULL DEFAULT 0 COMMENT '1 once the player pressed Ready: their bets can''t change anymore, and when everyone is ready the wheel spins',
  `betTimestamp` datetime NOT NULL COMMENT 'UTC, when the bets last changed'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-RouletteSpins`
--

CREATE TABLE `HBHub-RouletteSpins` (
  `spinId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `spinRound` bigint UNSIGNED DEFAULT NULL COMMENT 'tableRound in HBHub-RouletteTable, the same for everyone who bet on that spin. NULL for the solo spins from before the shared table',
  `spinNumber` tinyint UNSIGNED NOT NULL COMMENT '0-36, where the ball landed',
  `spinWagered` bigint UNSIGNED NOT NULL COMMENT 'Every bet on the spin together',
  `spinPayout` bigint UNSIGNED NOT NULL COMMENT 'What the winning bets paid back, the bets included, 0 when none won',
  `spinNet` bigint NOT NULL COMMENT 'Chips won (positive) or lost (negative) on the spin',
  `spinBets` json NOT NULL COMMENT 'Every bet and its chips, like {"17": 10, "0-1-2-3": 20, "red": 50} (src/assets/php/casino/roulette/roulette.php)',
  `spinLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was paid out',
  `spinTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-RouletteTable`
--

CREATE TABLE `HBHub-RouletteTable` (
  `tableId` tinyint UNSIGNED NOT NULL COMMENT 'Always 1: the whole site shares one Roulette table. Made by the code the first time it''s needed',
  `tableRound` bigint UNSIGNED NOT NULL DEFAULT 0 COMMENT 'The round being bet on, or the one that was just spun. Counts up',
  `tableStartedAt` bigint UNSIGNED DEFAULT NULL COMMENT 'Unix time in ms of the first bet on tableRound, which starts its clock. NULL while nobody has bets on it',
  `tableClosesAt` bigint UNSIGNED DEFAULT NULL COMMENT 'Unix time in ms when betting on tableRound closes and the wheel spins. NULL while nobody has bets on it',
  `tableNumber` tinyint UNSIGNED DEFAULT NULL COMMENT '0-36, where the ball landed in tableRound. NULL until it''s spun',
  `tableSpunAt` bigint UNSIGNED DEFAULT NULL COMMENT 'Unix time in ms when tableRound was spun',
  `tableVersion` int UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Goes up with every change, so the table''s polls can tell nothing happened'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Sessions`
--

CREATE TABLE `HBHub-Sessions` (
  `sessionId` char(32) NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `sessionGenerated` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `sessionValidUntil` datetime NOT NULL,
  `sessionTotpPending` tinyint(1) NOT NULL DEFAULT '0' COMMENT '0 Logged in\r\n1 Right password, waiting for the 2FA code',
  `sessionDevice` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'Browser and system, like "Chrome on Windows" (never the whole user agent)',
  `sessionLastSeen` datetime DEFAULT NULL COMMENT 'Last request with this session, written at most once a minute',
  `sessionFingerprintTimestamp` datetime DEFAULT NULL COMMENT 'Last browser fingerprint sent with this session (assets/php/fingerprint.php), at most once a day'
)ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-SlotSpins`
--

CREATE TABLE `HBHub-SlotSpins` (
  `spinId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `spinRequestId` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'slots.js''s own id for the spin, so one sent twice only counts once',
  `spinBet` bigint UNSIGNED NOT NULL,
  `spinStops` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Where each reel stopped on its strip, like "3,17,9" (src/assets/php/casino/slots/slots.php)',
  `spinPayout` bigint UNSIGNED NOT NULL COMMENT 'What the winning lines paid back, 0 when none won',
  `spinNet` bigint NOT NULL COMMENT 'Chips won (positive) or lost (negative) on the spin',
  `spinLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was spun',
  `spinTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-TaskClaims`
--

CREATE TABLE `HBHub-TaskClaims` (
  `claimId` bigint UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `claimSlot` int UNSIGNED NOT NULL COMMENT 'The 3-hour round it was collected in: rounds since 1 January 1970, 8 a day by the Danish date and hour (hbHubTasksRound() in src/assets/php/casino/tasks.php)',
  `claimTask` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'The task''s key in HBHUB_TASKS (like slotsSpins), or allDone for the bonus for collecting every task of the round',
  `claimChips` int UNSIGNED NOT NULL COMMENT 'The chips it gave (less when another of the person''s accounts had collected it already), also in HBHub-CasinoTransactions',
  `claimTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='The 3-hour tasks collected (src/assets/php/casino/tasks.php), one row per task per user per round. Progress isn''t stored: it''s counted from the games'' and chat''s own tables';

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-UnoChat`
--

CREATE TABLE `HBHub-UnoChat` (
  `chatMessageId` int UNSIGNED NOT NULL,
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who wrote it',
  `chatText` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `chatTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-UnoInvites`
--

CREATE TABLE `HBHub-UnoInvites` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL COMMENT 'Who is invited',
  `invitedByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The host who invited them, NULL once that account is gone',
  `inviteTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-UnoResults`
--

CREATE TABLE `HBHub-UnoResults` (
  `resultId` bigint UNSIGNED NOT NULL,
  `roomId` int UNSIGNED DEFAULT NULL COMMENT 'The room it was played in, NULL once the room is gone',
  `roomType` tinyint UNSIGNED NOT NULL COMMENT 'The room''s type then: 1 Public, 2 Invite-only, 3 Code',
  `userId` int UNSIGNED NOT NULL,
  `playerResult` tinyint UNSIGNED NOT NULL COMMENT '0 Lost\r\n1 Won\r\n2 Left the game before it was over (counts as a loss)',
  `playerPoints` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'What the winner scored: the value of the cards left in everyone else''s hands. 0 for everyone else',
  `playerCardsLeft` tinyint UNSIGNED NOT NULL COMMENT 'The cards left in their hand when the game ended (0 for the winner and for players who left, unless everyone had gone)',
  `gamePlayers` tinyint UNSIGNED NOT NULL COMMENT 'How many were dealt in (2-6)',
  `gameTurns` int UNSIGNED NOT NULL COMMENT 'Cards played in the game',
  `resultLeaderboard` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 counts on the leaderboards, 0 when the player had leaderboards turned off in their settings (userSettings.leaderboards) when it was stored',
  `resultTimestamp` datetime NOT NULL COMMENT 'UTC, when the game ended'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-UnoRooms`
--

CREATE TABLE `HBHub-UnoRooms` (
  `roomId` int UNSIGNED NOT NULL,
  `roomName` varchar(48) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `roomType` tinyint UNSIGNED NOT NULL COMMENT '1 Public (listed in the lobby)\r\n2 Invite-only (only invited users can join, also with the code)\r\n3 Code (anyone with the code can join)',
  `roomCode` char(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'Join code: capital letters and digits, without 0 O 1 I L',
  `roomHostUserId` int UNSIGNED DEFAULT NULL,
  `roomPhase` tinyint UNSIGNED NOT NULL DEFAULT '1' COMMENT '1 Waiting for players\r\n2 Being played\r\n3 Over, the players still there (the same as in roomState)',
  `roomRevision` int UNSIGNED NOT NULL DEFAULT '0' COMMENT 'Goes up on every change, so the game can tell when nothing changed since it last asked',
  `roomState` json NOT NULL COMMENT 'The game (src/assets/php/games/uno/game.php). Never sent to players as it is, as it has everyone''s cards and the order of the deck',
  `roomCreatedTimestamp` datetime NOT NULL COMMENT 'UTC'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-UnoSeats`
--

CREATE TABLE `HBHub-UnoSeats` (
  `roomId` int UNSIGNED NOT NULL,
  `userId` int UNSIGNED NOT NULL,
  `seatNumber` tinyint UNSIGNED NOT NULL COMMENT '1-6, the player''s seat in roomState (the order of play)',
  `seatJoinedTimestamp` datetime NOT NULL COMMENT 'UTC',
  `seatLastSeenTimestamp` datetime NOT NULL COMMENT 'UTC, kept up to date while the game is open, to tell who is away'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Users`
--

CREATE TABLE `HBHub-Users` (
  `userId` int UNSIGNED NOT NULL,
  `userName` varchar(35) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
  `userNameLower` varchar(35) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'NULL for a deleted account',
  `userDescription` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `userSettings` json DEFAULT NULL,
  `userAvatarAttachmentId` int UNSIGNED DEFAULT NULL,
  `userBannerAttachmentId` int UNSIGNED DEFAULT NULL COMMENT 'Their profile banner picture in HBHub-ChatAttachments, NULL for the colors in userSettings',
  `userIpv4AdresseOnAccountCreate` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `userIpv6AdresseOnAccountCreate` varchar(62) DEFAULT NULL,
  `userIpv4AdresseLastAccessed` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL,
  `userIpv6AdresseLastAccessed` varchar(62) DEFAULT NULL,
  `userPasswordHash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'NULL for a deleted account',
  `userTotpSecret` varchar(32) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'Base32 TOTP secret, NULL when 2FA is off',
  `userTotpLastStep` int UNSIGNED DEFAULT NULL COMMENT 'Time step of the last accepted 2FA code, so a code only works once',
  `userDiscordId` varchar(20) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The linked Discord account''s id, for logging in with Discord. NULL when none is linked',
  `userDiscordName` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci DEFAULT NULL COMMENT 'The linked Discord account''s username, shown in the settings and on the profile (unless profileShowDiscord is off). Updated on every Discord login and by the nightly job. NULL when none is linked',
  `userFailedLoginCount` smallint UNSIGNED DEFAULT '0' COMMENT 'NULL for a deleted account',
  `userStatus` tinyint UNSIGNED DEFAULT '1' COMMENT '1 Normal\r\n2 Normal (unlocked or unbanned by a site admin, not logged in since)\r\n3 Account Locked\r\n4 Banned\r\nNULL for a deleted account',
  `userRole` tinyint UNSIGNED DEFAULT '1' COMMENT '1 Normal User\r\n2 Admin\r\nNULL for a deleted account',
  `userCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `userLastSeenTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `userProfileChangedTimestamp` datetime DEFAULT NULL COMMENT 'When something visitors see on their profile last changed, the lastmod in the sitemap of profiles. NULL when it hasn''t since the column was added (the sitemap uses userCreatedTimestamp then) and for a deleted account',
  `userAccountLockedTimestamp` datetime DEFAULT NULL,
  `userPasswordResetUntil` datetime DEFAULT NULL COMMENT 'A site admin reset the password: until then, typing the name on the login page lets them choose a new one (src/assets/php/passwordReset.php). NULL when there''s no reset open',
  `userBannedTimestamp` datetime DEFAULT NULL,
  `userBannedReason` tinyint UNSIGNED DEFAULT NULL COMMENT '1 By a site admin\r\n2 Automatically, for uploading a banned profile picture\r\nNULL when not banned',
  `userGhostBannedTimestamp` datetime DEFAULT NULL COMMENT 'When a site admin ghost banned the account: what they do in chats only shows to themselves. NULL when not ghost banned',
  `userAttachmentTicketsExtra` smallint NOT NULL DEFAULT '0' COMMENT 'Chat attachment tickets a site admin added (positive) or took away (negative), on top of the 10 everyone has (20 for site admins)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `HBHub-Users`
--
-- The HB Hub System account (HBHUB_SYSTEM_USER_ID), which makes the class chats. Stored like a deleted account, so
-- nobody can log in to it and it's left out of every user list. Needs NO_AUTO_VALUE_ON_ZERO (set at the top) for id 0.
--

INSERT INTO `HBHub-Users` (`userId`, `userName`, `userNameLower`, `userPasswordHash`, `userFailedLoginCount`, `userStatus`, `userRole`) VALUES
(0, 'HB Hub System', NULL, NULL, NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `HBHub-Watchdog`
--

CREATE TABLE `HBHub-Watchdog` (
  `watchdogId` int UNSIGNED NOT NULL,
  `watchdogUserId` int UNSIGNED DEFAULT NULL COMMENT 'Who got them, NULL when not logged in (deleted with the account)',
  `watchdogCount` int UNSIGNED NOT NULL COMMENT 'How many errors the browser had',
  `watchdogPage` varchar(255) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL COMMENT 'The path of the page the user was on (no query), NULL when not known',
  `watchdogErrors` json NOT NULL COMMENT 'Which errors and how often: [{"kind": "http", "path": "/chat/", "status": 508, "message": null, "line": null, "count": 3}, ...], addresses without their query. Entries without a kind are 508s (see src/assets/php/watchdog.php)',
  `watchdogIpv4` varchar(15) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `watchdogIpv6` varchar(62) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `watchdogUserAgent` varchar(255) DEFAULT NULL COMMENT 'The browser''s user agent, as it sent the report',
  `watchdogFromDev` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 when it came from the dev site (dev branch), 2 from dev2 (farming-game branch), 0 from the live one (HBHUB_DEV_SITES in src/assets/php/devSite.php)',
  `watchdogCleared` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 when an admin cleared it from the list of reports (Clear the reports): still counted in the numbers at the top until it''s deleted after HBHUB_WATCHDOG_KEEP_DAYS',
  `watchdogSeenByUserId` int UNSIGNED DEFAULT NULL COMMENT 'The site admin who marked it as seen (NULL for ones cleared before this was kept)',
  `watchdogSeenTimestamp` datetime DEFAULT NULL COMMENT 'When an admin marked it as seen (Mark as seen, Mark all as seen, or clearing it), NULL while it is new (counted in the admin panel''s Needs a look)',
  `watchdogFirstTimestamp` datetime NOT NULL COMMENT 'When the first of them happened, by its age',
  `watchdogLastTimestamp` datetime NOT NULL COMMENT 'When the last of them happened, by its age',
  `watchdogCreatedTimestamp` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the report got through. Deleted after HBHUB_WATCHDOG_KEEP_DAYS'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Errors browsers had on the site (HTTP errors, failed requests and loads, JavaScript errors, CSP blocks), read on the admin panel (src/admin/watchdog.php)';

--
-- Indexes for dumped tables
--

--
-- Indexes for table `HBHub-AdminLog`
--
ALTER TABLE `HBHub-AdminLog`
  ADD PRIMARY KEY (`adminLogId`),
  ADD KEY `byTime` (`adminLogByUserId`,`adminLogTimestamp`),
  ADD KEY `user` (`adminLogUserId`),
  ADD KEY `chat` (`adminLogChatId`),
  ADD KEY `time` (`adminLogTimestamp`);

--
-- Indexes for table `HBHub-Announcements`
--
ALTER TABLE `HBHub-Announcements`
  ADD PRIMARY KEY (`announcementId`),
  ADD KEY `fk_announcements_by` (`announcementByUserId`);

--
-- Indexes for table `HBHub-Attachments`
--
ALTER TABLE `HBHub-Attachments`
  ADD PRIMARY KEY (`attachmentId`),
  ADD UNIQUE KEY `attachmentKey` (`attachmentKey`),
  ADD KEY `attachmentType` (`attachmentType`);

--
-- Indexes for table `HBHub-BaccaratInvites`
--
ALTER TABLE `HBHub-BaccaratInvites`
  ADD PRIMARY KEY (`roomId`,`userId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `fk_baccaratinvites_by` (`invitedByUserId`);

--
-- Indexes for table `HBHub-BaccaratPlayerRounds`
--
ALTER TABLE `HBHub-BaccaratPlayerRounds`
  ADD PRIMARY KEY (`playerRoundId`),
  ADD UNIQUE KEY `roundUser` (`roundId`,`userId`),
  ADD KEY `userTime` (`userId`,`playerTimestamp`),
  ADD KEY `playerTimestamp` (`playerTimestamp`),
  ADD KEY `fk_baccaratplayerrounds_room` (`roomId`);

--
-- Indexes for table `HBHub-BaccaratRooms`
--
ALTER TABLE `HBHub-BaccaratRooms`
  ADD PRIMARY KEY (`roomId`),
  ADD UNIQUE KEY `roomCode` (`roomCode`),
  ADD KEY `roomType` (`roomType`),
  ADD KEY `fk_baccaratrooms_host` (`roomHostUserId`);

--
-- Indexes for table `HBHub-BaccaratRounds`
--
ALTER TABLE `HBHub-BaccaratRounds`
  ADD PRIMARY KEY (`roundId`),
  ADD KEY `fk_baccaratrounds_room` (`roomId`);

--
-- Indexes for table `HBHub-BaccaratSeats`
--
ALTER TABLE `HBHub-BaccaratSeats`
  ADD PRIMARY KEY (`roomId`,`seatNumber`),
  ADD UNIQUE KEY `userId` (`userId`) COMMENT 'One Baccarat table at a time',
  ADD KEY `seatLastSeen` (`seatLastSeenTimestamp`);

--
-- Indexes for table `HBHub-BannedAvatars`
--
ALTER TABLE `HBHub-BannedAvatars`
  ADD PRIMARY KEY (`bannedAvatarId`),
  ADD UNIQUE KEY `bannedAvatarHash` (`bannedAvatarHash`),
  ADD UNIQUE KEY `bannedAvatarKey` (`bannedAvatarKey`),
  ADD KEY `fk_bannedavatars_from` (`bannedAvatarFromUserId`),
  ADD KEY `fk_bannedavatars_by` (`bannedAvatarAddedByUserId`);

--
-- Indexes for table `HBHub-BlackjackInvites`
--
ALTER TABLE `HBHub-BlackjackInvites`
  ADD PRIMARY KEY (`roomId`,`userId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `fk_blackjackinvites_by` (`invitedByUserId`);

--
-- Indexes for table `HBHub-BlackjackPlayerRounds`
--
ALTER TABLE `HBHub-BlackjackPlayerRounds`
  ADD PRIMARY KEY (`playerRoundId`),
  ADD UNIQUE KEY `roundUser` (`roundId`,`userId`),
  ADD KEY `userTime` (`userId`,`playerTimestamp`),
  ADD KEY `playerTimestamp` (`playerTimestamp`),
  ADD KEY `fk_blackjackplayerrounds_room` (`roomId`);

--
-- Indexes for table `HBHub-BlackjackRooms`
--
ALTER TABLE `HBHub-BlackjackRooms`
  ADD PRIMARY KEY (`roomId`),
  ADD UNIQUE KEY `roomCode` (`roomCode`),
  ADD KEY `roomType` (`roomType`),
  ADD KEY `fk_blackjackrooms_host` (`roomHostUserId`);

--
-- Indexes for table `HBHub-BlackjackRounds`
--
ALTER TABLE `HBHub-BlackjackRounds`
  ADD PRIMARY KEY (`roundId`),
  ADD KEY `fk_blackjackrounds_room` (`roomId`);

--
-- Indexes for table `HBHub-BlackjackSeats`
--
ALTER TABLE `HBHub-BlackjackSeats`
  ADD PRIMARY KEY (`roomId`,`seatNumber`),
  ADD UNIQUE KEY `userId` (`userId`) COMMENT 'One table at a time',
  ADD KEY `seatLastSeen` (`seatLastSeenTimestamp`);

--
-- Indexes for table `HBHub-BlockfallGames`
--
ALTER TABLE `HBHub-BlockfallGames`
  ADD PRIMARY KEY (`gameId`),
  ADD KEY `userResult` (`userId`,`gameResult`),
  ADD KEY `modeUser` (`gameMode`,`userId`,`gameResult`,`gameScore`);

--
-- Indexes for table `HBHub-CasinoTransactions`
--
ALTER TABLE `HBHub-CasinoTransactions`
  ADD PRIMARY KEY (`transactionId`),
  ADD KEY `userTime` (`userId`,`transactionTimestamp`),
  ADD KEY `gameReference` (`transactionGame`,`transactionReference`);

--
-- Indexes for table `HBHub-CasinoWallets`
--
ALTER TABLE `HBHub-CasinoWallets`
  ADD PRIMARY KEY (`userId`);

--
-- Indexes for table `HBHub-ChatAttachments`
--
ALTER TABLE `HBHub-ChatAttachments`
  ADD PRIMARY KEY (`attachmentId`),
  ADD UNIQUE KEY `attachmentKey` (`attachmentKey`),
  ADD KEY `userStatus` (`userId`,`attachmentStatus`),
  ADD KEY `statusExpires` (`attachmentStatus`,`attachmentExpiresTimestamp`),
  ADD KEY `fk_chatattachments_chat` (`chatId`),
  ADD KEY `fk_chatattachments_message` (`messageId`);

--
-- Indexes for table `HBHub-ChatMembers`
--
ALTER TABLE `HBHub-ChatMembers`
  ADD PRIMARY KEY (`chatId`,`userId`),
  ADD KEY `fk_members_user` (`userId`);

--
-- Indexes for table `HBHub-Chats`
--
ALTER TABLE `HBHub-Chats`
  ADD PRIMARY KEY (`chatId`),
  ADD KEY `chatName` (`chatName`),
  ADD KEY `chatCreatedBy` (`chatCreatedBy`),
  ADD KEY `fk_chats_icon` (`chatIconAttachmentId`),
  ADD UNIQUE KEY `chatClassKey` (`chatClassKey`);

--
-- Indexes for table `HBHub-ChessChat`
--
ALTER TABLE `HBHub-ChessChat`
  ADD PRIMARY KEY (`chatMessageId`),
  ADD KEY `roomMessage` (`roomId`,`chatMessageId`),
  ADD KEY `userTime` (`userId`,`chatTimestamp`);

--
-- Indexes for table `HBHub-ChessInvites`
--
ALTER TABLE `HBHub-ChessInvites`
  ADD PRIMARY KEY (`roomId`,`userId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `fk_chessinvites_by` (`invitedByUserId`);

--
-- Indexes for table `HBHub-ChessResults`
--
ALTER TABLE `HBHub-ChessResults`
  ADD PRIMARY KEY (`resultId`),
  ADD KEY `userResult` (`userId`,`playerResult`),
  ADD KEY `resultTimestamp` (`resultTimestamp`),
  ADD KEY `fk_chessresults_room` (`roomId`),
  ADD KEY `fk_chessresults_opponent` (`opponentUserId`);

--
-- Indexes for table `HBHub-ChessRooms`
--
ALTER TABLE `HBHub-ChessRooms`
  ADD PRIMARY KEY (`roomId`),
  ADD UNIQUE KEY `roomCode` (`roomCode`),
  ADD KEY `typePhase` (`roomType`,`roomPhase`),
  ADD KEY `fk_chessrooms_host` (`roomHostUserId`);

--
-- Indexes for table `HBHub-ChessSeats`
--
ALTER TABLE `HBHub-ChessSeats`
  ADD PRIMARY KEY (`roomId`,`seatNumber`),
  ADD UNIQUE KEY `userId` (`userId`) COMMENT 'One chess game at a time',
  ADD KEY `seatLastSeen` (`seatLastSeenTimestamp`);

--
-- Indexes for table `HBHub-DeviceFingerprints`
--
ALTER TABLE `HBHub-DeviceFingerprints`
  ADD PRIMARY KEY (`fingerprintHash`,`userId`),
  ADD KEY `userLastSeen` (`userId`,`fingerprintLastSeenTimestamp`);

--
-- Indexes for table `HBHub-DoodleEntries`
--
ALTER TABLE `HBHub-DoodleEntries`
  ADD PRIMARY KEY (`entryId`),
  ADD UNIQUE KEY `roomStep` (`roomId`,`gameNumber`,`chainNumber`,`stepNumber`),
  ADD KEY `fk_doodleentries_user` (`userId`);

--
-- Indexes for table `HBHub-DoodleRooms`
--
ALTER TABLE `HBHub-DoodleRooms`
  ADD PRIMARY KEY (`roomId`),
  ADD UNIQUE KEY `roomCode` (`roomCode`),
  ADD KEY `typePhase` (`roomType`,`roomPhase`),
  ADD KEY `fk_doodlerooms_host` (`roomHostUserId`);

--
-- Indexes for table `HBHub-DoodleResults`
--
ALTER TABLE `HBHub-DoodleResults`
  ADD PRIMARY KEY (`resultId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `resultTimestamp` (`resultTimestamp`),
  ADD KEY `fk_doodleresults_room` (`roomId`);

--
-- Indexes for table `HBHub-DoodleSeats`
--
ALTER TABLE `HBHub-DoodleSeats`
  ADD PRIMARY KEY (`roomId`,`seatNumber`),
  ADD UNIQUE KEY `userId` (`userId`) COMMENT 'One Doodle Chain game at a time',
  ADD KEY `seatLastSeen` (`seatLastSeenTimestamp`);

--
-- Indexes for table `HBHub-FarmChat`
--
ALTER TABLE `HBHub-FarmChat`
  ADD PRIMARY KEY (`chatMessageId`),
  ADD KEY `userTime` (`userId`,`chatTimestamp`),
  ADD KEY `chatTime` (`chatTimestamp`);

--
-- Indexes for table `HBHub-FarmChatReads`
--
ALTER TABLE `HBHub-FarmChatReads`
  ADD PRIMARY KEY (`userId`);

--
-- Indexes for table `HBHub-FarmSaves`
--
ALTER TABLE `HBHub-FarmSaves`
  ADD PRIMARY KEY (`userId`) COMMENT 'One save per user',
  ADD KEY `coinsAllTime` (`saveCoinsAllTime`);

--
-- Indexes for table `HBHub-FarmDevSaves`
--
ALTER TABLE `HBHub-FarmDevSaves`
  ADD PRIMARY KEY (`userId`) COMMENT 'One save per user',
  ADD KEY `coinsAllTime` (`saveCoinsAllTime`);

--
-- Indexes for table `HBHub-FarmSlots`
--
ALTER TABLE `HBHub-FarmSlots`
  ADD PRIMARY KEY (`userId`,`slotIsTest`,`slotNumber`);

--
-- Indexes for table `HBHub-FarmCollections`
--
ALTER TABLE `HBHub-FarmCollections`
  ADD PRIMARY KEY (`userId`,`collectionIsTest`);

--
-- Indexes for table `HBHub-FarmTrades`
--
ALTER TABLE `HBHub-FarmTrades`
  ADD PRIMARY KEY (`tradeId`),
  ADD KEY `userTest` (`userId`,`tradeIsTest`),
  ADD KEY `testTime` (`tradeIsTest`,`tradeTimestamp`),
  ADD KEY `tradeTo` (`tradeToUserId`),
  ADD KEY `tradeTaker` (`tradeTakerId`);

--
-- Indexes for table `HBHub-Feedback`
--
ALTER TABLE `HBHub-Feedback`
  ADD PRIMARY KEY (`feedbackId`),
  ADD KEY `userTime` (`feedbackUserId`,`feedbackCreatedTimestamp`),
  ADD KEY `fk_feedback_done` (`feedbackDoneByUserId`),
  ADD KEY `fk_feedback_seen` (`feedbackSeenByUserId`),
  ADD KEY `fk_feedback_folder` (`feedbackFolderId`),
  ADD KEY `fk_feedback_progress` (`feedbackProgressUserId`);

--
-- Indexes for table `HBHub-FeedbackFolders`
--
ALTER TABLE `HBHub-FeedbackFolders`
  ADD PRIMARY KEY (`folderId`),
  ADD KEY `fk_feedbackFolder_parent` (`folderParentId`),
  ADD KEY `fk_feedbackFolder_creator` (`folderCreatedByUserId`);

--
-- Indexes for table `HBHub-GifCache`
--
ALTER TABLE `HBHub-GifCache`
  ADD PRIMARY KEY (`gifCacheKey`),
  ADD KEY `gifCacheExpires` (`gifCacheExpiresTimestamp`);

--
-- Indexes for table `HBHub-GiphyCalls`
--
ALTER TABLE `HBHub-GiphyCalls`
  ADD PRIMARY KEY (`giphyCallHour`);

--
-- Indexes for table `HBHub-LoginDevices`
--
ALTER TABLE `HBHub-LoginDevices`
  ADD PRIMARY KEY (`deviceTokenHash`,`userId`),
  ADD KEY `userLastUsed` (`userId`,`deviceLastUsedTimestamp`);

--
-- Indexes for table `HBHub-MatadorChat`
--
ALTER TABLE `HBHub-MatadorChat`
  ADD PRIMARY KEY (`chatMessageId`),
  ADD KEY `roomMessage` (`roomId`,`chatMessageId`),
  ADD KEY `userTime` (`userId`,`chatTimestamp`);

--
-- Indexes for table `HBHub-MatadorInvites`
--
ALTER TABLE `HBHub-MatadorInvites`
  ADD PRIMARY KEY (`roomId`,`userId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `fk_matadorinvites_by` (`invitedByUserId`);

--
-- Indexes for table `HBHub-MatadorResults`
--
ALTER TABLE `HBHub-MatadorResults`
  ADD PRIMARY KEY (`resultId`),
  ADD KEY `userWon` (`userId`,`playerWon`),
  ADD KEY `resultTimestamp` (`resultTimestamp`),
  ADD KEY `fk_matadorresults_room` (`roomId`);

--
-- Indexes for table `HBHub-MatadorRooms`
--
ALTER TABLE `HBHub-MatadorRooms`
  ADD PRIMARY KEY (`roomId`),
  ADD UNIQUE KEY `roomCode` (`roomCode`),
  ADD KEY `typePhase` (`roomType`,`roomPhase`),
  ADD KEY `fk_matadorrooms_host` (`roomHostUserId`),
  ADD KEY `fk_matadorrooms_owner` (`roomOwnerUserId`);

--
-- Indexes for table `HBHub-MatadorSaves`
--
ALTER TABLE `HBHub-MatadorSaves`
  ADD PRIMARY KEY (`userId`),
  ADD KEY `fk_matadorsaves_room` (`saveRoomId`);

--
-- Indexes for table `HBHub-MatadorSeats`
--
ALTER TABLE `HBHub-MatadorSeats`
  ADD PRIMARY KEY (`roomId`,`seatNumber`),
  ADD UNIQUE KEY `userId` (`userId`) COMMENT 'One game at a time',
  ADD KEY `seatLastSeen` (`seatLastSeenTimestamp`);

--
-- Indexes for table `HBHub-MessageReactions`
--
ALTER TABLE `HBHub-MessageReactions`
  ADD PRIMARY KEY (`reactionId`),
  ADD UNIQUE KEY `messageUserEmoji` (`messageId`,`userId`,`reactionEmoji`) COMMENT 'Each emoji once per person on a message',
  ADD KEY `fk_messagereactions_user` (`userId`);

--
-- Indexes for table `HBHub-Messages`
--
ALTER TABLE `HBHub-Messages`
  ADD PRIMARY KEY (`messageId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `chatId` (`chatId`),
  ADD KEY `messageTimestamp` (`messageSentTimestamp`,`chatId`),
  ADD KEY `fk_messages_replyto` (`messageReplyToId`),
  ADD KEY `fk_messages_eventuser` (`messageEventUserId`),
  ADD KEY `messagePinned` (`chatId`,`messagePinnedTimestamp`),
  ADD KEY `fk_messages_pinnedby` (`messagePinnedBy`),
  ADD KEY `messageDeleted` (`messageDeletedTimestamp`);

--
-- Indexes for table `HBHub-Notifications`
--
ALTER TABLE `HBHub-Notifications`
  ADD PRIMARY KEY (`notificationId`),
  ADD KEY `userUnread` (`userId`,`notificationReadTimestamp`),
  ADD KEY `fk_notifications_by` (`notificationByUserId`);

--
-- Indexes for table `HBHub-WordleGames`
--
ALTER TABLE `HBHub-WordleGames`
  ADD PRIMARY KEY (`userId`,`gameLanguage`,`gameDate`) COMMENT 'One game per user, language and day',
  ADD KEY `languageDate` (`gameLanguage`,`gameDate`);

--
-- Indexes for table `HBHub-WordleWords`
--
ALTER TABLE `HBHub-WordleWords`
  ADD PRIMARY KEY (`wordLanguage`,`wordDate`),
  ADD KEY `languageWord` (`wordLanguage`,`wordText`);

--
-- Indexes for table `HBHub-WordleRandomGames`
--
ALTER TABLE `HBHub-WordleRandomGames`
  ADD PRIMARY KEY (`userId`,`gameLanguage`) COMMENT 'One random game per user and language';

--
-- Indexes for table `HBHub-MinesweeperGames`
--
ALTER TABLE `HBHub-MinesweeperGames`
  ADD PRIMARY KEY (`gameId`),
  ADD KEY `userResult` (`userId`,`gameResult`),
  ADD KEY `sizeUser` (`gameSize`,`userId`,`gameResult`,`gameMs`);

--
-- Indexes for table `HBHub-SudokuGames`
--
ALTER TABLE `HBHub-SudokuGames`
  ADD PRIMARY KEY (`gameId`),
  ADD KEY `userResult` (`userId`,`gameResult`),
  ADD KEY `levelResult` (`gameLevel`,`gameResult`,`userId`,`gameMs`);

--
-- Indexes for table `HBHub-ColorConnectGames`
--
ALTER TABLE `HBHub-ColorConnectGames`
  ADD PRIMARY KEY (`gameId`),
  ADD KEY `userResult` (`userId`,`gameResult`),
  ADD KEY `levelResult` (`gameLevel`,`gameResult`,`userId`,`gameMs`);

--
-- Indexes for table `HBHub-SnakeGames`
--
ALTER TABLE `HBHub-SnakeGames`
  ADD PRIMARY KEY (`gameId`),
  ADD KEY `userResult` (`userId`,`gameResult`),
  ADD KEY `speedUser` (`gameSpeed`,`userId`,`gameResult`,`gameScore`);

--
-- Indexes for table `HBHub-SlopeGames`
--
ALTER TABLE `HBHub-SlopeGames`
  ADD PRIMARY KEY (`gameId`),
  ADD KEY `userResult` (`userId`,`gameResult`),
  ADD KEY `resultUser` (`gameResult`,`userId`,`gameScore`);

--
-- Indexes for table `HBHub-MinerAnomalyTimes`
--
ALTER TABLE `HBHub-MinerAnomalyTimes`
  ADD PRIMARY KEY (`timeUserId`,`timeAnomaly`,`timeWeek`),
  ADD KEY `weekAnomaly` (`timeWeek`,`timeAnomaly`,`timeBest`);

--
-- Indexes for table `HBHub-MinerContributions`
--
ALTER TABLE `HBHub-MinerContributions`
  ADD PRIMARY KEY (`contributionId`),
  ADD KEY `engineUser` (`contributionEngineId`,`contributionUserId`,`contributionParts`),
  ADD KEY `engineAnomaly` (`contributionEngineId`,`contributionAnomaly`),
  ADD KEY `userId` (`contributionUserId`);

--
-- Indexes for table `HBHub-MinerEngines`
--
ALTER TABLE `HBHub-MinerEngines`
  ADD PRIMARY KEY (`engineId`),
  ADD UNIQUE KEY `engineNumber` (`engineNumber`);

--
-- Indexes for table `HBHub-MinerBrowserCrashes`
--
ALTER TABLE `HBHub-MinerBrowserCrashes`
  ADD PRIMARY KEY (`browserCrashId`),
  ADD KEY `createdTimestamp` (`browserCrashCreatedTimestamp`);

--
-- Indexes for table `HBHub-MinerCrashReports`
--
ALTER TABLE `HBHub-MinerCrashReports`
  ADD PRIMARY KEY (`crashReportId`),
  ADD KEY `userTime` (`crashReportUserId`,`crashReportCreatedTimestamp`),
  ADD KEY `createdTimestamp` (`crashReportCreatedTimestamp`),
  ADD KEY `fk_crash_seen` (`crashReportSeenByUserId`);

--
-- Indexes for table `HBHub-MinerSaves`
--
ALTER TABLE `HBHub-MinerSaves`
  ADD PRIMARY KEY (`userId`) COMMENT 'One save per user',
  ADD KEY `oreAllTime` (`saveOreAllTime`);

--
-- Indexes for table `HBHub-MinerDevSaves`
--
ALTER TABLE `HBHub-MinerDevSaves`
  ADD PRIMARY KEY (`userId`) COMMENT 'One save per user',
  ADD KEY `oreAllTime` (`saveOreAllTime`);

--
-- Indexes for table `HBHub-PageSources`
--
ALTER TABLE `HBHub-PageSources`
  ADD PRIMARY KEY (`viewDate`,`viewSource`,`viewPath`) COMMENT 'One row per source, page and day';

--
-- Indexes for table `HBHub-PageViews`
--
ALTER TABLE `HBHub-PageViews`
  ADD PRIMARY KEY (`viewDate`,`viewPath`) COMMENT 'One row per page and day';

--
-- Indexes for table `HBHub-PengebySaves`
--
ALTER TABLE `HBHub-PengebySaves`
  ADD PRIMARY KEY (`userId`) COMMENT 'One save per user';

--
-- Indexes for table `HBHub-RouletteBets`
--
ALTER TABLE `HBHub-RouletteBets`
  ADD PRIMARY KEY (`userId`) COMMENT 'Bets on one round at a time',
  ADD KEY `round` (`betRound`);

--
-- Indexes for table `HBHub-RouletteSpins`
--
ALTER TABLE `HBHub-RouletteSpins`
  ADD PRIMARY KEY (`spinId`),
  ADD KEY `userTime` (`userId`,`spinTimestamp`),
  ADD KEY `round` (`spinRound`);

--
-- Indexes for table `HBHub-RouletteTable`
--
ALTER TABLE `HBHub-RouletteTable`
  ADD PRIMARY KEY (`tableId`);

--
-- Indexes for table `HBHub-Sessions`
--
ALTER TABLE `HBHub-Sessions`
  ADD PRIMARY KEY (`sessionId`),
  ADD KEY `userId` (`userId`);

--
-- Indexes for table `HBHub-SlotSpins`
--
ALTER TABLE `HBHub-SlotSpins`
  ADD PRIMARY KEY (`spinId`),
  ADD UNIQUE KEY `userRequest` (`userId`,`spinRequestId`),
  ADD KEY `userTime` (`userId`,`spinTimestamp`),
  ADD KEY `time` (`spinTimestamp`);

--
-- Indexes for table `HBHub-TaskClaims`
--
ALTER TABLE `HBHub-TaskClaims`
  ADD PRIMARY KEY (`claimId`),
  ADD UNIQUE KEY `userSlotTask` (`userId`,`claimSlot`,`claimTask`) COMMENT 'Each task once per user per round';

--
-- Indexes for table `HBHub-UnoChat`
--
ALTER TABLE `HBHub-UnoChat`
  ADD PRIMARY KEY (`chatMessageId`),
  ADD KEY `roomMessage` (`roomId`,`chatMessageId`),
  ADD KEY `userTime` (`userId`,`chatTimestamp`);

--
-- Indexes for table `HBHub-UnoInvites`
--
ALTER TABLE `HBHub-UnoInvites`
  ADD PRIMARY KEY (`roomId`,`userId`),
  ADD KEY `userId` (`userId`),
  ADD KEY `fk_unoinvites_by` (`invitedByUserId`);

--
-- Indexes for table `HBHub-UnoResults`
--
ALTER TABLE `HBHub-UnoResults`
  ADD PRIMARY KEY (`resultId`),
  ADD KEY `userResult` (`userId`,`playerResult`),
  ADD KEY `resultTimestamp` (`resultTimestamp`),
  ADD KEY `fk_unoresults_room` (`roomId`);

--
-- Indexes for table `HBHub-UnoRooms`
--
ALTER TABLE `HBHub-UnoRooms`
  ADD PRIMARY KEY (`roomId`),
  ADD UNIQUE KEY `roomCode` (`roomCode`),
  ADD KEY `typePhase` (`roomType`,`roomPhase`),
  ADD KEY `fk_unorooms_host` (`roomHostUserId`);

--
-- Indexes for table `HBHub-UnoSeats`
--
ALTER TABLE `HBHub-UnoSeats`
  ADD PRIMARY KEY (`roomId`,`seatNumber`),
  ADD UNIQUE KEY `userId` (`userId`) COMMENT 'One UNO game at a time',
  ADD KEY `seatLastSeen` (`seatLastSeenTimestamp`);

--
-- Indexes for table `HBHub-Users`
--
ALTER TABLE `HBHub-Users`
  ADD PRIMARY KEY (`userId`),
  ADD UNIQUE KEY `userNameLower` (`userNameLower`),
  ADD UNIQUE KEY `userDiscordId` (`userDiscordId`),
  ADD KEY `fk_users_avatar` (`userAvatarAttachmentId`),
  ADD KEY `fk_users_banner` (`userBannerAttachmentId`);

--
-- Indexes for table `HBHub-Watchdog`
--
ALTER TABLE `HBHub-Watchdog`
  ADD PRIMARY KEY (`watchdogId`),
  ADD KEY `createdTimestamp` (`watchdogCreatedTimestamp`),
  ADD KEY `fk_watchdog_user` (`watchdogUserId`),
  ADD KEY `fk_watchdog_seen` (`watchdogSeenByUserId`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `HBHub-AdminLog`
--
ALTER TABLE `HBHub-AdminLog`
  MODIFY `adminLogId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Announcements`
--
ALTER TABLE `HBHub-Announcements`
  MODIFY `announcementId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Attachments`
--
ALTER TABLE `HBHub-Attachments`
  MODIFY `attachmentId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BaccaratPlayerRounds`
--
ALTER TABLE `HBHub-BaccaratPlayerRounds`
  MODIFY `playerRoundId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BaccaratRooms`
--
ALTER TABLE `HBHub-BaccaratRooms`
  MODIFY `roomId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BaccaratRounds`
--
ALTER TABLE `HBHub-BaccaratRounds`
  MODIFY `roundId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BannedAvatars`
--
ALTER TABLE `HBHub-BannedAvatars`
  MODIFY `bannedAvatarId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BlackjackPlayerRounds`
--
ALTER TABLE `HBHub-BlackjackPlayerRounds`
  MODIFY `playerRoundId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BlackjackRooms`
--
ALTER TABLE `HBHub-BlackjackRooms`
  MODIFY `roomId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BlackjackRounds`
--
ALTER TABLE `HBHub-BlackjackRounds`
  MODIFY `roundId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-BlockfallGames`
--
ALTER TABLE `HBHub-BlockfallGames`
  MODIFY `gameId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-CasinoTransactions`
--
ALTER TABLE `HBHub-CasinoTransactions`
  MODIFY `transactionId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-ChatAttachments`
--
ALTER TABLE `HBHub-ChatAttachments`
  MODIFY `attachmentId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Chats`
--
ALTER TABLE `HBHub-Chats`
  MODIFY `chatId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-ChessChat`
--
ALTER TABLE `HBHub-ChessChat`
  MODIFY `chatMessageId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-ChessResults`
--
ALTER TABLE `HBHub-ChessResults`
  MODIFY `resultId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-ChessRooms`
--
ALTER TABLE `HBHub-ChessRooms`
  MODIFY `roomId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-DoodleEntries`
--
ALTER TABLE `HBHub-DoodleEntries`
  MODIFY `entryId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-DoodleResults`
--
ALTER TABLE `HBHub-DoodleResults`
  MODIFY `resultId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-DoodleRooms`
--
ALTER TABLE `HBHub-DoodleRooms`
  MODIFY `roomId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-FarmChat`
--
ALTER TABLE `HBHub-FarmChat`
  MODIFY `chatMessageId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-FarmTrades`
--
ALTER TABLE `HBHub-FarmTrades`
  MODIFY `tradeId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Feedback`
--
ALTER TABLE `HBHub-Feedback`
  MODIFY `feedbackId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-FeedbackFolders`
--
ALTER TABLE `HBHub-FeedbackFolders`
  MODIFY `folderId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MatadorChat`
--
ALTER TABLE `HBHub-MatadorChat`
  MODIFY `chatMessageId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MatadorResults`
--
ALTER TABLE `HBHub-MatadorResults`
  MODIFY `resultId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MatadorRooms`
--
ALTER TABLE `HBHub-MatadorRooms`
  MODIFY `roomId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MessageReactions`
--
ALTER TABLE `HBHub-MessageReactions`
  MODIFY `reactionId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Messages`
--
ALTER TABLE `HBHub-Messages`
  MODIFY `messageId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MinerContributions`
--
ALTER TABLE `HBHub-MinerContributions`
  MODIFY `contributionId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MinesweeperGames`
--
ALTER TABLE `HBHub-MinesweeperGames`
  MODIFY `gameId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-SudokuGames`
--
ALTER TABLE `HBHub-SudokuGames`
  MODIFY `gameId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-ColorConnectGames`
--
ALTER TABLE `HBHub-ColorConnectGames`
  MODIFY `gameId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-SnakeGames`
--
ALTER TABLE `HBHub-SnakeGames`
  MODIFY `gameId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-SlopeGames`
--
ALTER TABLE `HBHub-SlopeGames`
  MODIFY `gameId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MinerEngines`
--
ALTER TABLE `HBHub-MinerEngines`
  MODIFY `engineId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MinerBrowserCrashes`
--
ALTER TABLE `HBHub-MinerBrowserCrashes`
  MODIFY `browserCrashId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-MinerCrashReports`
--
ALTER TABLE `HBHub-MinerCrashReports`
  MODIFY `crashReportId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Notifications`
--
ALTER TABLE `HBHub-Notifications`
  MODIFY `notificationId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-RouletteSpins`
--
ALTER TABLE `HBHub-RouletteSpins`
  MODIFY `spinId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-SlotSpins`
--
ALTER TABLE `HBHub-SlotSpins`
  MODIFY `spinId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-TaskClaims`
--
ALTER TABLE `HBHub-TaskClaims`
  MODIFY `claimId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-UnoChat`
--
ALTER TABLE `HBHub-UnoChat`
  MODIFY `chatMessageId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-UnoResults`
--
ALTER TABLE `HBHub-UnoResults`
  MODIFY `resultId` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-UnoRooms`
--
ALTER TABLE `HBHub-UnoRooms`
  MODIFY `roomId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Users`
--
ALTER TABLE `HBHub-Users`
  MODIFY `userId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `HBHub-Watchdog`
--
ALTER TABLE `HBHub-Watchdog`
  MODIFY `watchdogId` int UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `HBHub-AdminLog`
--
ALTER TABLE `HBHub-AdminLog`
  ADD CONSTRAINT `fk_adminlog_by` FOREIGN KEY (`adminLogByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_adminlog_chat` FOREIGN KEY (`adminLogChatId`) REFERENCES `HBHub-Chats` (`chatId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_adminlog_user` FOREIGN KEY (`adminLogUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-Announcements`
--
ALTER TABLE `HBHub-Announcements`
  ADD CONSTRAINT `fk_announcements_by` FOREIGN KEY (`announcementByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-BaccaratInvites`
--
ALTER TABLE `HBHub-BaccaratInvites`
  ADD CONSTRAINT `fk_baccaratinvites_by` FOREIGN KEY (`invitedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_baccaratinvites_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BaccaratRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_baccaratinvites_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-BaccaratPlayerRounds`
--
ALTER TABLE `HBHub-BaccaratPlayerRounds`
  ADD CONSTRAINT `fk_baccaratplayerrounds_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BaccaratRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_baccaratplayerrounds_round` FOREIGN KEY (`roundId`) REFERENCES `HBHub-BaccaratRounds` (`roundId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_baccaratplayerrounds_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-BaccaratRooms`
--
ALTER TABLE `HBHub-BaccaratRooms`
  ADD CONSTRAINT `fk_baccaratrooms_host` FOREIGN KEY (`roomHostUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-BaccaratRounds`
--
ALTER TABLE `HBHub-BaccaratRounds`
  ADD CONSTRAINT `fk_baccaratrounds_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BaccaratRooms` (`roomId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-BaccaratSeats`
--
ALTER TABLE `HBHub-BaccaratSeats`
  ADD CONSTRAINT `fk_baccaratseats_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BaccaratRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_baccaratseats_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-BannedAvatars`
--
ALTER TABLE `HBHub-BannedAvatars`
  ADD CONSTRAINT `fk_bannedavatars_by` FOREIGN KEY (`bannedAvatarAddedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_bannedavatars_from` FOREIGN KEY (`bannedAvatarFromUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-BlackjackInvites`
--
ALTER TABLE `HBHub-BlackjackInvites`
  ADD CONSTRAINT `fk_blackjackinvites_by` FOREIGN KEY (`invitedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_blackjackinvites_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BlackjackRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_blackjackinvites_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-BlackjackPlayerRounds`
--
ALTER TABLE `HBHub-BlackjackPlayerRounds`
  ADD CONSTRAINT `fk_blackjackplayerrounds_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BlackjackRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_blackjackplayerrounds_round` FOREIGN KEY (`roundId`) REFERENCES `HBHub-BlackjackRounds` (`roundId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_blackjackplayerrounds_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-BlackjackRooms`
--
ALTER TABLE `HBHub-BlackjackRooms`
  ADD CONSTRAINT `fk_blackjackrooms_host` FOREIGN KEY (`roomHostUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-BlackjackRounds`
--
ALTER TABLE `HBHub-BlackjackRounds`
  ADD CONSTRAINT `fk_blackjackrounds_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BlackjackRooms` (`roomId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-BlackjackSeats`
--
ALTER TABLE `HBHub-BlackjackSeats`
  ADD CONSTRAINT `fk_blackjackseats_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-BlackjackRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_blackjackseats_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-BlockfallGames`
--
ALTER TABLE `HBHub-BlockfallGames`
  ADD CONSTRAINT `fk_blockfallgames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-CasinoTransactions`
--
ALTER TABLE `HBHub-CasinoTransactions`
  ADD CONSTRAINT `fk_casinotransactions_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-CasinoWallets`
--
ALTER TABLE `HBHub-CasinoWallets`
  ADD CONSTRAINT `fk_casinowallets_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-ChatAttachments`
--
ALTER TABLE `HBHub-ChatAttachments`
  ADD CONSTRAINT `fk_chatattachments_chat` FOREIGN KEY (`chatId`) REFERENCES `HBHub-Chats` (`chatId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_chatattachments_message` FOREIGN KEY (`messageId`) REFERENCES `HBHub-Messages` (`messageId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_chatattachments_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-ChatMembers`
--
ALTER TABLE `HBHub-ChatMembers`
  ADD CONSTRAINT `fk_members_chat` FOREIGN KEY (`chatId`) REFERENCES `HBHub-Chats` (`chatId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_members_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-Chats`
--
ALTER TABLE `HBHub-Chats`
  ADD CONSTRAINT `fk_chats_icon` FOREIGN KEY (`chatIconAttachmentId`) REFERENCES `HBHub-Attachments` (`attachmentId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-ChessChat`
--
ALTER TABLE `HBHub-ChessChat`
  ADD CONSTRAINT `fk_chesschat_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-ChessRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_chesschat_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-ChessInvites`
--
ALTER TABLE `HBHub-ChessInvites`
  ADD CONSTRAINT `fk_chessinvites_by` FOREIGN KEY (`invitedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_chessinvites_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-ChessRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_chessinvites_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-ChessResults`
--
ALTER TABLE `HBHub-ChessResults`
  ADD CONSTRAINT `fk_chessresults_opponent` FOREIGN KEY (`opponentUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_chessresults_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-ChessRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_chessresults_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-ChessRooms`
--
ALTER TABLE `HBHub-ChessRooms`
  ADD CONSTRAINT `fk_chessrooms_host` FOREIGN KEY (`roomHostUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-ChessSeats`
--
ALTER TABLE `HBHub-ChessSeats`
  ADD CONSTRAINT `fk_chessseats_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-ChessRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_chessseats_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-DeviceFingerprints`
--
ALTER TABLE `HBHub-DeviceFingerprints`
  ADD CONSTRAINT `fk_devicefingerprints_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-DoodleEntries`
--
ALTER TABLE `HBHub-DoodleEntries`
  ADD CONSTRAINT `fk_doodleentries_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-DoodleRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_doodleentries_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-DoodleResults`
--
ALTER TABLE `HBHub-DoodleResults`
  ADD CONSTRAINT `fk_doodleresults_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-DoodleRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_doodleresults_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-DoodleRooms`
--
ALTER TABLE `HBHub-DoodleRooms`
  ADD CONSTRAINT `fk_doodlerooms_host` FOREIGN KEY (`roomHostUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-DoodleSeats`
--
ALTER TABLE `HBHub-DoodleSeats`
  ADD CONSTRAINT `fk_doodleseats_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-DoodleRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_doodleseats_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmChat`
--
ALTER TABLE `HBHub-FarmChat`
  ADD CONSTRAINT `fk_farmchat_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmChatReads`
--
ALTER TABLE `HBHub-FarmChatReads`
  ADD CONSTRAINT `fk_farmchatreads_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmSaves`
--
ALTER TABLE `HBHub-FarmSaves`
  ADD CONSTRAINT `fk_farmsaves_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmDevSaves`
--
ALTER TABLE `HBHub-FarmDevSaves`
  ADD CONSTRAINT `fk_farmdevsaves_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmSlots`
--
ALTER TABLE `HBHub-FarmSlots`
  ADD CONSTRAINT `fk_farmslots_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmCollections`
--
ALTER TABLE `HBHub-FarmCollections`
  ADD CONSTRAINT `fk_farmcollections_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-FarmTrades`
--
ALTER TABLE `HBHub-FarmTrades`
  ADD CONSTRAINT `fk_farmtrades_taker` FOREIGN KEY (`tradeTakerId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_farmtrades_to` FOREIGN KEY (`tradeToUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_farmtrades_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-Feedback`
--
ALTER TABLE `HBHub-Feedback`
  ADD CONSTRAINT `fk_feedback_done` FOREIGN KEY (`feedbackDoneByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_feedback_folder` FOREIGN KEY (`feedbackFolderId`) REFERENCES `HBHub-FeedbackFolders` (`folderId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_feedback_progress` FOREIGN KEY (`feedbackProgressUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_feedback_seen` FOREIGN KEY (`feedbackSeenByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_feedback_user` FOREIGN KEY (`feedbackUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-FeedbackFolders`
--
ALTER TABLE `HBHub-FeedbackFolders`
  ADD CONSTRAINT `fk_feedbackFolder_creator` FOREIGN KEY (`folderCreatedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_feedbackFolder_parent` FOREIGN KEY (`folderParentId`) REFERENCES `HBHub-FeedbackFolders` (`folderId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-LoginDevices`
--
ALTER TABLE `HBHub-LoginDevices`
  ADD CONSTRAINT `fk_logindevices_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MatadorChat`
--
ALTER TABLE `HBHub-MatadorChat`
  ADD CONSTRAINT `fk_matadorchat_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-MatadorRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_matadorchat_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MatadorInvites`
--
ALTER TABLE `HBHub-MatadorInvites`
  ADD CONSTRAINT `fk_matadorinvites_by` FOREIGN KEY (`invitedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_matadorinvites_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-MatadorRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_matadorinvites_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MatadorResults`
--
ALTER TABLE `HBHub-MatadorResults`
  ADD CONSTRAINT `fk_matadorresults_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-MatadorRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_matadorresults_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MatadorRooms`
--
ALTER TABLE `HBHub-MatadorRooms`
  ADD CONSTRAINT `fk_matadorrooms_host` FOREIGN KEY (`roomHostUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_matadorrooms_owner` FOREIGN KEY (`roomOwnerUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-MatadorSaves`
--
ALTER TABLE `HBHub-MatadorSaves`
  ADD CONSTRAINT `fk_matadorsaves_room` FOREIGN KEY (`saveRoomId`) REFERENCES `HBHub-MatadorRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_matadorsaves_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MatadorSeats`
--
ALTER TABLE `HBHub-MatadorSeats`
  ADD CONSTRAINT `fk_matadorseats_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-MatadorRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_matadorseats_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MessageReactions`
--
ALTER TABLE `HBHub-MessageReactions`
  ADD CONSTRAINT `fk_messagereactions_message` FOREIGN KEY (`messageId`) REFERENCES `HBHub-Messages` (`messageId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_messagereactions_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-Messages`
--
ALTER TABLE `HBHub-Messages`
  ADD CONSTRAINT `fk_messages_chat` FOREIGN KEY (`chatId`) REFERENCES `HBHub-Chats` (`chatId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_messages_replyto` FOREIGN KEY (`messageReplyToId`) REFERENCES `HBHub-Messages` (`messageId`),
  ADD CONSTRAINT `fk_messages_eventuser` FOREIGN KEY (`messageEventUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_messages_pinnedby` FOREIGN KEY (`messagePinnedBy`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_messages_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-Notifications`
--
ALTER TABLE `HBHub-Notifications`
  ADD CONSTRAINT `fk_notifications_by` FOREIGN KEY (`notificationByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_notifications_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-WordleGames`
--
ALTER TABLE `HBHub-WordleGames`
  ADD CONSTRAINT `fk_wordlegames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-WordleRandomGames`
--
ALTER TABLE `HBHub-WordleRandomGames`
  ADD CONSTRAINT `fk_wordlerandomgames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MinesweeperGames`
--
ALTER TABLE `HBHub-MinesweeperGames`
  ADD CONSTRAINT `fk_minesweepergames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-SudokuGames`
--
ALTER TABLE `HBHub-SudokuGames`
  ADD CONSTRAINT `fk_sudokugames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-ColorConnectGames`
--
ALTER TABLE `HBHub-ColorConnectGames`
  ADD CONSTRAINT `fk_colorconnectgames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-SnakeGames`
--
ALTER TABLE `HBHub-SnakeGames`
  ADD CONSTRAINT `fk_snakegames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-SlopeGames`
--
ALTER TABLE `HBHub-SlopeGames`
  ADD CONSTRAINT `fk_slopegames_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MinerAnomalyTimes`
--
ALTER TABLE `HBHub-MinerAnomalyTimes`
  ADD CONSTRAINT `fk_mineranomalytimes_user` FOREIGN KEY (`timeUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MinerContributions`
--
ALTER TABLE `HBHub-MinerContributions`
  ADD CONSTRAINT `fk_minercontributions_engine` FOREIGN KEY (`contributionEngineId`) REFERENCES `HBHub-MinerEngines` (`engineId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_minercontributions_user` FOREIGN KEY (`contributionUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MinerCrashReports`
--
ALTER TABLE `HBHub-MinerCrashReports`
  ADD CONSTRAINT `fk_crash_seen` FOREIGN KEY (`crashReportSeenByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_minercrashreports_user` FOREIGN KEY (`crashReportUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MinerSaves`
--
ALTER TABLE `HBHub-MinerSaves`
  ADD CONSTRAINT `fk_minersaves_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-MinerDevSaves`
--
ALTER TABLE `HBHub-MinerDevSaves`
  ADD CONSTRAINT `fk_minerdevsaves_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-PengebySaves`
--
ALTER TABLE `HBHub-PengebySaves`
  ADD CONSTRAINT `fk_pengebysaves_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-RouletteBets`
--
ALTER TABLE `HBHub-RouletteBets`
  ADD CONSTRAINT `fk_roulettebets_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-RouletteSpins`
--
ALTER TABLE `HBHub-RouletteSpins`
  ADD CONSTRAINT `fk_roulettespins_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-Sessions`
--
ALTER TABLE `HBHub-Sessions`
  ADD CONSTRAINT `fk_sessions_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-SlotSpins`
--
ALTER TABLE `HBHub-SlotSpins`
  ADD CONSTRAINT `fk_slotspins_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-TaskClaims`
--
ALTER TABLE `HBHub-TaskClaims`
  ADD CONSTRAINT `fk_taskclaims_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-UnoChat`
--
ALTER TABLE `HBHub-UnoChat`
  ADD CONSTRAINT `fk_unochat_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-UnoRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_unochat_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-UnoInvites`
--
ALTER TABLE `HBHub-UnoInvites`
  ADD CONSTRAINT `fk_unoinvites_by` FOREIGN KEY (`invitedByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_unoinvites_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-UnoRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_unoinvites_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-UnoResults`
--
ALTER TABLE `HBHub-UnoResults`
  ADD CONSTRAINT `fk_unoresults_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-UnoRooms` (`roomId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_unoresults_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-UnoRooms`
--
ALTER TABLE `HBHub-UnoRooms`
  ADD CONSTRAINT `fk_unorooms_host` FOREIGN KEY (`roomHostUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-UnoSeats`
--
ALTER TABLE `HBHub-UnoSeats`
  ADD CONSTRAINT `fk_unoseats_room` FOREIGN KEY (`roomId`) REFERENCES `HBHub-UnoRooms` (`roomId`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_unoseats_user` FOREIGN KEY (`userId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;

--
-- Constraints for table `HBHub-Users`
--
ALTER TABLE `HBHub-Users`
  ADD CONSTRAINT `fk_users_avatar` FOREIGN KEY (`userAvatarAttachmentId`) REFERENCES `HBHub-Attachments` (`attachmentId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_users_banner` FOREIGN KEY (`userBannerAttachmentId`) REFERENCES `HBHub-ChatAttachments` (`attachmentId`) ON DELETE SET NULL;

--
-- Constraints for table `HBHub-Watchdog`
--
ALTER TABLE `HBHub-Watchdog`
  ADD CONSTRAINT `fk_watchdog_seen` FOREIGN KEY (`watchdogSeenByUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_watchdog_user` FOREIGN KEY (`watchdogUserId`) REFERENCES `HBHub-Users` (`userId`) ON DELETE CASCADE;
CREATE TABLE `HBHub-BattleshipsRooms` (
  roomId INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  roomCode CHAR(6) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  roomType TINYINT UNSIGNED NOT NULL COMMENT '1 Public, 2 Code, 3 AI',
  roomPhase TINYINT UNSIGNED NOT NULL COMMENT '1 Waiting, 2 Placement or play, 3 Finished',
  roomView CHAR(2) NOT NULL,
  roomState JSON NOT NULL,
  updatedAt DATETIME NOT NULL,
  INDEX (updatedAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `HBHub-BattleshipsSeats` (
  userId INT UNSIGNED NOT NULL PRIMARY KEY,
  roomId INT UNSIGNED NOT NULL,
  seatNumber TINYINT UNSIGNED NOT NULL,
  seatLastSeenTimestamp DATETIME NOT NULL,
  UNIQUE (roomId, seatNumber),
  FOREIGN KEY (roomId) REFERENCES `HBHub-BattleshipsRooms` (roomId) ON DELETE CASCADE,
  FOREIGN KEY (userId) REFERENCES `HBHub-Users` (userId) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `HBHub-BattleshipsResults` (
    roomId INT UNSIGNED NOT NULL,
    userId INT UNSIGNED NOT NULL,
    roomView CHAR(2) NOT NULL,
    playerWon TINYINT UNSIGNED NOT NULL,
    shots SMALLINT UNSIGNED DEFAULT NULL,
    PRIMARY KEY (roomId, userId),
    FOREIGN KEY (userId) REFERENCES `HBHub-Users` (userId) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
