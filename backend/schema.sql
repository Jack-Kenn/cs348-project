CREATE DATABASE IF NOT EXISTS boardgame_log;
USE boardgame_log;

DROP TABLE IF EXISTS SessionPlayers;
DROP TABLE IF EXISTS PlaySessions;
DROP TABLE IF EXISTS Players;
DROP TABLE IF EXISTS Games;

CREATE TABLE Games (
    game_id         INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100) NOT NULL,
    complexity      DECIMAL(2, 1),
    is_cooperative  BOOLEAN,
    min_players     INT,
    max_players     INT
);

CREATE TABLE Players (
    player_id       INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100) NOT NULL
);

CREATE TABLE PlaySessions (
    session_id      INT AUTO_INCREMENT PRIMARY KEY,
    play_date       DATE NOT NULL,
    game_id         INT NOT NULL,
    result          ENUM('win', 'loss'),
    duration        INT,
    notes           VARCHAR(255),
    CONSTRAINT       fk_session_game
        FOREIGN KEY (game_id) REFERENCES Games(game_id)
);

CREATE TABLE SessionPlayers (
    session_id      INT NOT NULL,
    player_id       INT NOT NULL,
    score           INT,
    placement       INT,
    PRIMARY KEY (session_id, player_id),
    CONSTRAINT fk_sp_session
        FOREIGN KEY (session_id) REFERENCES PlaySessions(session_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_sp_player
        FOREIGN KEY (player_id) REFERENCES Players(player_id)
);

CREATE INDEX index_sessions_date ON PlaySessions(play_date);

CREATE INDEX index_sp_placement ON SessionPlayers(placement);


INSERT INTO Games (name, complexity, is_cooperative, min_players, max_players) VALUES
    ('Clank! Catacombs', 2.49, FALSE, 2, 4),
    ('Wyrmspan', 2.83, FALSE, 1, 5),
    ('Dune: Imperium - Uprising', 3.53, FALSE, 1, 6),
    ('Bohnanza', 1.67, FALSE, 3, 7);

INSERT INTO Players (name) VALUES
    ('Jack'),
    ('Sam'),
    ('Drake'),
    ('Grace'),
    ('Puth');

INSERT INTO PlaySessions (play_date, game_id, result, duration, notes) VALUES
    ('2026-11-12', 1, NULL, 90, 'Tied game, grace won with tie breaker');
INSERT INTO SessionPlayers (session_id, player_id, score, placement) VALUES
    (1, 4, 16, 1),
    (1, 1, 16, 2),
    (1, 5, 15, 3),
    (1, 3, 13, 4),
    (1, 2, 11, 5);


