const db = require('../config/db');

const getBooksPage = async (req, res, next) => {
    const { query: searchQuery, searchBy, sortBy, sortOrder } = req.query;
    const sortedByWithDefault = sortBy || 'title';
    const sortOrderWithDefault = sortOrder || 'asc';

    try {
        // 기본 쿼리 구성
        let sql = `
            SELECT 
                b.BookID as id,
                b.Title as title,
                b.Author as author,
                GROUP_CONCAT(c.CategoryName SEPARATOR ', ') as categories,
                b.TotalQuantity as total_quantity,
                COUNT(bi.ItemID) as total_items,
                SUM(CASE WHEN bi.IsAvailable = TRUE THEN 1 ELSE 0 END) as available_quantity
            FROM Book b
            LEFT JOIN BookCategory bc ON b.BookID = bc.BookID
            LEFT JOIN Category c ON bc.CategoryID = c.CategoryID
            LEFT JOIN BookItem bi ON b.BookID = bi.BookID
        `;

        let whereConditions = [];
        let params = [];

        // 검색 조건 추가
        if (searchQuery && searchBy) {
            switch (searchBy) {
                case 'title':
                    whereConditions.push('b.Title LIKE ?');
                    params.push(`%${searchQuery}%`);
                    break;
                case 'author':
                    whereConditions.push('b.Author LIKE ?');
                    params.push(`%${searchQuery}%`);
                    break;
                case 'category':
                    whereConditions.push('c.CategoryName LIKE ?');
                    params.push(`%${searchQuery}%`);
                    break;
            }
        }

        if (whereConditions.length > 0) {
            sql += ' WHERE ' + whereConditions.join(' AND ');
        }

        sql += ' GROUP BY b.BookID, b.Title, b.Author, b.TotalQuantity';

        // 정렬 조건 추가
        const validSortColumns = ['title', 'author', 'total_quantity', 'available_quantity'];
        const validSortOrders = ['asc', 'desc'];
        
        const sortColumn = validSortColumns.includes(sortedByWithDefault) ? sortedByWithDefault : 'title';
        const sortOrder = validSortOrders.includes(sortOrderWithDefault) ? sortOrderWithDefault : 'asc';
        
        sql += ` ORDER BY ${sortColumn} ${sortOrder}`;

        const booksResult = await db.query(sql, params);
        const books = booksResult[0];

        res.render('pages/books', {
            title: 'All Books',
            books: books,
            sortBy: sortColumn,
            sortOrder: sortOrder,
            query: searchQuery,
            searchBy: searchBy
        });
    } catch (err) {
        next(err);
    }
};


const getAddBookPage = async (req, res, next) => {
    try {
        // 카테고리 목록 가져오기
        const categoriesResult = await db.query('SELECT CategoryID as id, CategoryName as name FROM Category ORDER BY CategoryName');
        const categories = categoriesResult[0];

        // 기존 저자 목록 가져오기 (중복 제거)
        const authorsResult = await db.query('SELECT DISTINCT Author as name FROM Book ORDER BY Author');
        const authors = authorsResult[0].map(author => ({ id: author.name, name: author.name }));

        res.render('pages/add-book', {
            title: 'Add New Book',
            categories: categories,
            authors: authors,
        });
    } catch (err) {
        next(err);
    }
};


const postAddBook = async (req, res, next) => {
    const { title, author, quantity, categories } = req.body;

    try {
        // 입력값 검증
        if (!title || !author || !quantity || !categories) {
            return res.render('pages/add-book', {
                title: 'Add New Book',
                error: '모든 필드를 입력해주세요.',
                categories: [],
                authors: []
            });
        }

        const quantityNum = parseInt(quantity);
        if (quantityNum <= 0) {
            return res.render('pages/add-book', {
                title: 'Add New Book',
                error: '수량은 1 이상이어야 합니다.',
                categories: [],
                authors: []
            });
        }

        // 도서 추가
        const bookResult = await db.query(
            'INSERT INTO Book (Title, Author, TotalQuantity) VALUES (?, ?, ?)',
            [title, author, quantityNum]
        );
        const bookId = bookResult[0].insertId;

        // 카테고리 연결
        const categoryIds = Array.isArray(categories) ? categories : [categories];
        for (const categoryId of categoryIds) {
            await db.query(
                'INSERT INTO BookCategory (BookID, CategoryID) VALUES (?, ?)',
                [bookId, parseInt(categoryId)]
            );
        }

        // 도서 아이템 생성 (수량만큼)
        for (let i = 0; i < quantityNum; i++) {
            await db.query(
                'INSERT INTO BookItem (BookID, IsAvailable) VALUES (?, TRUE)',
                [bookId]
            );
        }

        res.redirect('/books?message=도서가 성공적으로 추가되었습니다.');
    } catch (err) {
        console.error('Add book error:', err);
        return res.render('pages/add-book', {
            title: 'Add New Book',
            error: '도서 추가 중 오류가 발생했습니다.',
            categories: [],
            authors: []
        });
    }
};


const postDeleteBookInstance = async (req, res, next) => {
    const bookInstanceId = Number(req.params.id);

    try {
        // 해당 BookItem의 BookID를 먼저 조회
        const [itemResult] = await db.query(
            'SELECT BookID FROM BookItem WHERE ItemID = ?',
            [bookInstanceId]
        );

        if (itemResult.length === 0) {
            return res.status(404).send('책 인스턴스를 찾을 수 없습니다.');
        }

        const bookId = itemResult[0].BookID;

        // BookItem 삭제
        await db.query('DELETE FROM BookItem WHERE ItemID = ?', [bookInstanceId]);

        // 해당 책의 남은 인스턴스 개수 확인
        const [remainingItems] = await db.query(
            'SELECT COUNT(*) as count FROM BookItem WHERE BookID = ?',
            [bookId]
        );

        // 만약 남은 인스턴스가 없다면 책 정보도 삭제
        if (remainingItems[0].count === 0) {
            // 관련된 모든 데이터 삭제 (외래키 제약조건 때문에 순서 중요)
            await db.query('DELETE FROM BookCategory WHERE BookID = ?', [bookId]);
            await db.query('DELETE FROM Reservation WHERE BookID = ?', [bookId]);
            await db.query('DELETE FROM Book WHERE BookID = ?', [bookId]);
        } else {
            // 남은 인스턴스가 있다면 TotalQuantity 업데이트
            await db.query(
                'UPDATE Book SET TotalQuantity = ? WHERE BookID = ?',
                [remainingItems[0].count, bookId]
            );
        }

        res.redirect('/books');
    } catch (err) {
        next(err);
    }
};


const postBorrowBook = async (req, res, next) => {
    const bookInstanceId = Number(req.params.id);
    const userId = req.session.userId;

    if (!userId) {
        return res.redirect('/login');
    }

    try {
        // 사용자 연체 상태 확인
        const userResult = await db.query('SELECT OverdueFlag FROM User WHERE UserID = ?', [userId]);
        if (userResult[0].length === 0) {
            const err = new Error('사용자를 찾을 수 없습니다.');
            err.status = 404;
            return next(err);
        }

        if (userResult[0][0].OverdueFlag) {
            const err = new Error('연체 상태입니다. 도서를 반납한 후 대출하세요.');
            err.status = 400;
            return next(err);
        }

        // 현재 대출 중인 도서 수 확인
        const currentLoansResult = await db.query(
            'SELECT COUNT(*) as count FROM Loan l JOIN BookItem bi ON l.ItemID = bi.ItemID WHERE l.UserID = ? AND l.ReturnDate > CURDATE()',
            [userId]
        );
        const currentLoanCount = currentLoansResult[0][0].count;

        if (currentLoanCount >= 3) {
            const err = new Error('최대 대출 한도(3권)에 도달했습니다.');
            err.status = 400;
            return next(err);
        }

        // 도서 아이템 정보 확인
        const itemResult = await db.query(
            'SELECT bi.ItemID, bi.BookID, bi.IsAvailable FROM BookItem bi WHERE bi.ItemID = ?',
            [bookInstanceId]
        );

        if (itemResult[0].length === 0) {
            const err = new Error('도서를 찾을 수 없습니다.');
            err.status = 404;
            return next(err);
        }

        const item = itemResult[0][0];
        if (!item.IsAvailable) {
            const err = new Error('이미 대출 중인 도서입니다.');
            err.status = 400;
            return next(err);
        }

        // 동일한 책을 이미 대출 중인지 확인
        const sameBookLoanResult = await db.query(
            'SELECT COUNT(*) as count FROM Loan l JOIN BookItem bi ON l.ItemID = bi.ItemID WHERE l.UserID = ? AND bi.BookID = ? AND l.ReturnDate > CURDATE()',
            [userId, item.BookID]
        );

        if (sameBookLoanResult[0][0].count > 0) {
            const err = new Error('동일한 책을 이미 대출 중입니다.');
            err.status = 400;
            return next(err);
        }

        // 대출 처리
        const returnDate = new Date();
        returnDate.setDate(returnDate.getDate() + 14); // 14일 후 반납 예정

        await db.query(
            'INSERT INTO Loan (UserID, ItemID, LoanDate, ReturnDate) VALUES (?, ?, CURDATE(), ?)',
            [userId, bookInstanceId, returnDate]
        );

        await db.query(
            'UPDATE BookItem SET IsAvailable = FALSE WHERE ItemID = ?',
            [bookInstanceId]
        );

        res.redirect('/books?message=도서가 성공적으로 대출되었습니다.');
    } catch (err) {
        next(err);
    }
};


const postReturnBook = async (req, res, next) => {
    const borrowingId = Number(req.params.id);
    const userId = req.session.userId;

    if (!userId) {
        return res.redirect('/login');
    }

    try {
        // 대출 기록 확인
        const loanResult = await db.query(
            'SELECT l.*, bi.ItemID FROM Loan l JOIN BookItem bi ON l.ItemID = bi.ItemID WHERE l.LoanID = ? AND l.UserID = ?',
            [borrowingId, userId]
        );

        if (loanResult[0].length === 0) {
            const err = new Error('대출 기록을 찾을 수 없습니다.');
            err.status = 404;
            return next(err);
        }

        const loan = loanResult[0][0];

        // 반납 처리
        await db.query(
            'UPDATE BookItem SET IsAvailable = TRUE WHERE ItemID = ?',
            [loan.ItemID]
        );

        await db.query(
            'DELETE FROM Loan WHERE LoanID = ?',
            [borrowingId]
        );

        // 연체 상태 업데이트 (7일 이상 연체된 경우)
        const overdueDays = Math.floor((new Date() - new Date(loan.ReturnDate)) / (1000 * 60 * 60 * 24));
        if (overdueDays > 7) {
            await db.query(
                'UPDATE User SET OverdueFlag = TRUE WHERE UserID = ?',
                [userId]
            );
        }

        res.redirect('/borrowings?message=도서가 성공적으로 반납되었습니다.');
    } catch (err) {
        next(err);
    }
};


const getBookInstances = async (req, res, next) => {
    const bookId = Number(req.params.id);

    try {
        const instancesResult = await db.query(`
            SELECT 
                bi.ItemID as id,
                bi.BookID as book_id,
                l.LoanID as borrowing_id,
                l.UserID as borrowed_by,
                l.LoanDate as borrow_date,
                CASE 
                    WHEN bi.IsAvailable = TRUE THEN 'available'
                    ELSE 'borrowed'
                END as status
            FROM BookItem bi
            LEFT JOIN Loan l ON bi.ItemID = l.ItemID AND l.ReturnDate > CURDATE()
            WHERE bi.BookID = ?
            ORDER BY bi.ItemID
        `, [bookId]);

        const instances = instancesResult[0].map(instance => ({
            id: instance.id,
            book_id: instance.book_id,
            borrowing_id: instance.borrowing_id,
            borrowed_by: instance.borrowed_by,
            borrow_date: instance.borrow_date ? instance.borrow_date.toISOString().split('T')[0] : null,
            status: instance.status
        }));

        res.json(instances);
    } catch (err) {
        next(err);
    }
};

// 도서 예약 기능 추가
const postReserveBook = async (req, res, next) => {
    const bookId = Number(req.params.id);
    const userId = req.session.userId;

    try {
        // 이미 예약한 도서인지 확인
        const existingReservationResult = await db.query(
            'SELECT * FROM Reservation WHERE UserID = ? AND BookID = ? AND Status = "active"',
            [userId, bookId]
        );

        if (existingReservationResult[0].length > 0) {
            const err = new Error('이미 예약한 도서입니다.');
            err.status = 400;
            return next(err);
        }

        // 예약 생성
        await db.query(
            'INSERT INTO Reservation (UserID, BookID, ReservationDate, Status) VALUES (?, ?, CURDATE(), "active")',
            [userId, bookId]
        );

        res.redirect('/books?message=도서가 성공적으로 예약되었습니다.');
    } catch (err) {
        next(err);
    }
};

const getReservationsPage = async (req, res, next) => {
    const userId = req.session.userId;

    try {
        const reservationsResult = await db.query(`
            SELECT 
                r.ReservationID as id,
                r.BookID,
                b.Title as book_title,
                b.Author as book_author,
                r.ReservationDate,
                r.Status,
                CASE 
                    WHEN bi.IsAvailable = TRUE THEN 'available'
                    ELSE 'unavailable'
                END as book_status
            FROM Reservation r
            JOIN Book b ON r.BookID = b.BookID
            LEFT JOIN BookItem bi ON b.BookID = bi.BookID AND bi.IsAvailable = TRUE
            WHERE r.UserID = ? AND r.Status = 'active'
            ORDER BY r.ReservationDate DESC
        `, [userId]);

        const reservations = reservationsResult[0];

        res.render('pages/reservations', {
            title: 'My Reservations',
            reservations: reservations,
            message: req.query.message
        });
    } catch (err) {
        next(err);
    }
};

const postCancelReservation = async (req, res, next) => {
    const reservationId = Number(req.params.id);
    const userId = req.session.userId;

    try {
        await db.query(
            'UPDATE Reservation SET Status = "cancelled" WHERE ReservationID = ? AND UserID = ?',
            [reservationId, userId]
        );

        res.redirect('/reservations?message=예약이 취소되었습니다.');
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getBooksPage,
    getAddBookPage,
    postAddBook,
    postDeleteBookInstance,
    postBorrowBook,
    postReturnBook,
    getBookInstances,
    postReserveBook,
    getReservationsPage,
    postCancelReservation
};