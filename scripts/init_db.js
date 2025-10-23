const mysql = require('mysql2/promise');
require('dotenv').config();

const initDB = async () => {
    try {
        // 데이터베이스에 연결
        const db = require('../config/db');
        
        // Drop existing tables in the correct order
        console.log('Deleting existing tables...');
        // TODO: 기존 테이블 제거하는 코드를 작성하세요.
        await db.query('drop table if exists Reservation');
        await db.query('drop table if exists BookCategory');
        await db.query('drop table if exists Loan');
        await db.query('drop table if exists BookItem');
        await db.query('drop table if exists Book');
        await db.query('drop table if exists Category');
        await db.query('drop table if exists User');
        // Create tables
        console.log('Creating new tables...');
        // TODO: 설계한 스키마에 맞춰 새로운 테이블을 생성하는 코드를 작성하세요.

        await db.query(`
            CREATE TABLE User (
                UserID VARCHAR(20) PRIMARY KEY,
                Password VARCHAR(255) NOT NULL,
                IsAdmin BOOLEAN NOT NULL,
                RegistrationCode VARCHAR(20) NULL,
                OverdueFlag BOOLEAN NOT NULL DEFAULT FALSE
            );
        `);

        await db.query(`
            CREATE TABLE Book (
                BookID INT PRIMARY KEY AUTO_INCREMENT,
                Title VARCHAR(255) NOT NULL,
                Author VARCHAR(100) NOT NULL,
                TotalQuantity INT NOT NULL
            );
        `);

        await db.query(`
            CREATE TABLE Category (
                CategoryID INT PRIMARY KEY,
                CategoryName VARCHAR(100) NOT NULL UNIQUE
            );
        `);

        await db.query(`
            CREATE TABLE BookItem (
                ItemID INT PRIMARY KEY AUTO_INCREMENT,
                BookID INT NOT NULL,
                IsAvailable BOOLEAN NOT NULL DEFAULT TRUE,

                FOREIGN KEY (BookID) REFERENCES Book(BookID)
            )    
        `);

        await db.query(`
            CREATE TABLE BookCategory (
                BookID INT NOT NULL,
                CategoryID INT NOT NULL,
                
                PRIMARY KEY (BookID, CategoryID),
                FOREIGN KEY (BookID) REFERENCES Book(BookID),
                FOREIGN KEY (CategoryID) REFERENCES Category(CategoryID)
            );
        `);

        await db.query(`
            CREATE TABLE Loan (
                LoanID INT PRIMARY KEY AUTO_INCREMENT,
                UserID VARCHAR(20) NOT NULL,
                ItemID INT NOT NULL,
                LoanDate DATE NOT NULL,
                ReturnDate DATE NOT NULL,

                FOREIGN KEY (UserID) REFERENCES User(UserID),
                FOREIGN KEY (ItemID) REFERENCES BookItem(ItemID)
            ); 
        `);

        await db.query(`
            CREATE TABLE Reservation (
                ReservationID INT PRIMARY KEY AUTO_INCREMENT,
                UserID VARCHAR(20) NOT NULL,
                BookID INT NOT NULL,
                ReservationDate DATE NOT NULL,
                Status ENUM('active', 'cancelled', 'fulfilled') NOT NULL DEFAULT 'active',

                FOREIGN KEY (UserID) REFERENCES User(UserID),
                FOREIGN KEY (BookID) REFERENCES Book(BookID)
            );
        `);

        // Insert sample data
        console.log('Inserting sample data...');
        
        // Insert Users
        await db.query(`
            INSERT INTO User (UserID, Password, IsAdmin, RegistrationCode, OverdueFlag) VALUES
            ('admin', 'admin123', TRUE, 'ADMIN001', FALSE),
            ('user001', 'user123', FALSE, 'USER001', FALSE),
            ('user002', 'user123', FALSE, 'USER002', FALSE),
            ('user003', 'user123', FALSE, 'USER003', TRUE),
            ('user004', 'user123', FALSE, 'USER004', FALSE),
            ('user005', 'user123', FALSE, 'USER005', FALSE),
            ('user006', 'user123', FALSE, 'USER006', TRUE),
            ('user007', 'user123', FALSE, 'USER007', FALSE),
            ('user008', 'user123', FALSE, 'USER008', FALSE),
            ('user009', 'user123', FALSE, 'USER009', FALSE),
            ('user010', 'user123', FALSE, 'USER010', TRUE)
        `);

        // Insert Categories
        await db.query(`
            INSERT INTO Category (CategoryID, CategoryName) VALUES
            (1, '소설'),
            (2, '과학'),
            (3, '역사'),
            (4, '철학'),
            (5, '컴퓨터'),
            (6, '경제'),
            (7, '예술'),
            (8, '수학'),
            (9, '물리학'),
            (10, '화학'),
            (11, '생물학'),
            (12, '심리학'),
            (13, '사회학'),
            (14, '정치학'),
            (15, '법학')
        `);

        // Insert Books
        await db.query(`
            INSERT INTO Book (Title, Author, TotalQuantity) VALUES
            ('해리포터와 마법사의 돌', 'J.K. 롤링', 3),
            ('1984', '조지 오웰', 2),
            ('데이터베이스 시스템', '김철수', 4),
            ('자바스크립트 완벽 가이드', '이영희', 2),
            ('세계사', '박민수', 1),
            ('철학의 이해', '최지영', 3),
            ('경제학 원론', '정현우', 2),
            ('미술사', '강소영', 1),
            ('파이썬 프로그래밍', '김개발', 3),
            ('네트워크 기초', '이네트', 2),
            ('토지', '박경리', 2),
            ('삼국지', '나관중', 3),
            ('수학의 정석', '홍성대', 4),
            ('물리학의 이해', '이물리', 2),
            ('화학 기초', '박화학', 2),
            ('생물학 개론', '김생물', 3),
            ('심리학의 이해', '이심리', 2),
            ('사회학 개론', '박사회', 2),
            ('정치학 원론', '김정치', 2),
            ('법학 개론', '이법학', 2),
            ('알고리즘과 자료구조', '김알고', 3),
            ('웹 개발 실무', '박웹', 2),
            ('모바일 앱 개발', '이모바일', 2),
            ('인공지능 기초', '김AI', 2),
            ('머신러닝 입문', '박ML', 2)
        `);

        // Insert BookItems (각 책마다 개별 아이템 생성)
        await db.query(`
            INSERT INTO BookItem (BookID, IsAvailable) VALUES
            (1, TRUE), (1, TRUE), (1, FALSE),
            (2, TRUE), (2, FALSE),
            (3, TRUE), (3, TRUE), (3, TRUE), (3, FALSE),
            (4, TRUE), (4, FALSE),
            (5, FALSE),
            (6, TRUE), (6, TRUE), (6, FALSE),
            (7, TRUE), (7, FALSE),
            (8, TRUE),
            (9, TRUE), (9, TRUE), (9, FALSE),
            (10, TRUE), (10, FALSE),
            (11, TRUE), (11, FALSE),
            (12, TRUE), (12, TRUE), (12, FALSE),
            (13, TRUE), (13, TRUE), (13, TRUE), (13, FALSE),
            (14, TRUE), (14, FALSE),
            (15, TRUE), (15, FALSE),
            (16, TRUE), (16, TRUE), (16, FALSE),
            (17, TRUE), (17, FALSE),
            (18, TRUE), (18, FALSE),
            (19, TRUE), (19, FALSE),
            (20, TRUE), (20, FALSE),
            (21, TRUE), (21, TRUE), (21, FALSE),
            (22, TRUE), (22, FALSE),
            (23, TRUE), (23, FALSE),
            (24, TRUE), (24, FALSE),
            (25, TRUE), (25, FALSE)
        `);

        // Insert BookCategory relationships
        await db.query(`
            INSERT INTO BookCategory (BookID, CategoryID) VALUES
            (1, 1),  -- 해리포터: 소설
            (2, 1),  -- 1984: 소설
            (3, 5),  -- 데이터베이스 시스템: 컴퓨터
            (4, 5),  -- 자바스크립트 완벽 가이드: 컴퓨터
            (5, 3),  -- 세계사: 역사
            (6, 4),  -- 철학의 이해: 철학
            (7, 6),  -- 경제학 원론: 경제
            (8, 7),  -- 미술사: 예술
            (9, 5),  -- 파이썬 프로그래밍: 컴퓨터
            (10, 5), -- 네트워크 기초: 컴퓨터
            (11, 1), -- 토지: 소설
            (12, 3), -- 삼국지: 역사
            (13, 8), -- 수학의 정석: 수학
            (14, 9), -- 물리학의 이해: 물리학
            (15, 10), -- 화학 기초: 화학
            (16, 11), -- 생물학 개론: 생물학
            (17, 12), -- 심리학의 이해: 심리학
            (18, 13), -- 사회학 개론: 사회학
            (19, 14), -- 정치학 원론: 정치학
            (20, 15), -- 법학 개론: 법학
            (21, 5),  -- 알고리즘과 자료구조: 컴퓨터
            (22, 5),  -- 웹 개발 실무: 컴퓨터
            (23, 5),  -- 모바일 앱 개발: 컴퓨터
            (24, 5),  -- 인공지능 기초: 컴퓨터
            (25, 5)   -- 머신러닝 입문: 컴퓨터
        `);

        // Insert Loans (일부 책이 대출 중인 상태)
        await db.query(`
            INSERT INTO Loan (UserID, ItemID, LoanDate, ReturnDate) VALUES
            ('user001', 3, '2025-09-15', '2025-09-29'),
            ('user002', 5, '2025-09-20', '2025-09-25'),
            ('user003', 8, '2025-09-10', '2025-09-17'),
            ('user001', 10, '2025-09-25', '2025-10-08'),
            ('user004', 15, '2025-09-28', '2025-10-11'),
            ('user002', 20, '2025-09-30', '2025-10-13'),
            ('user003', 22, '2025-09-12', '2025-09-19'),
            ('user005', 1, '2025-09-18', '2025-10-02'),
            ('user006', 2, '2025-09-22', '2025-10-06'),
            ('user007', 4, '2025-09-26', '2025-10-10'),
            ('user008', 6, '2025-09-14', '2025-09-28'),
            ('user009', 7, '2025-09-16', '2025-09-30'),
            ('user010', 9, '2025-09-24', '2025-10-08'),
            ('user001', 11, '2025-09-11', '2025-09-25'),
            ('user002', 12, '2025-09-19', '2025-10-03'),
            ('user003', 13, '2025-09-13', '2025-09-27'),
            ('user004', 14, '2025-09-21', '2025-10-05'),
            ('user005', 16, '2025-09-17', '2025-10-01'),
            ('user006', 17, '2025-09-23', '2025-10-07'),
            ('user007', 18, '2025-09-15', '2025-09-29')
        `);

        console.log('Sample data inserted successfully.');
        console.log('Database initialization completed successfully.');
    } catch (err) {
        console.error('Database initialization failed:', err);
    } finally {
        const db = require('../config/db');
        db.pool.end();
    }
};

initDB();