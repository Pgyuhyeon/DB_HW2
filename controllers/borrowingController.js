const db = require('../config/db');

const getBorrowingsPage = async (req, res, next) => {
    const userId = req.session.userId;

    if (!userId) {
        return res.redirect('/login');
    }

    try {
        // 현재 대출 중인 도서 목록
        const currentBorrowingsResult = await db.query(`
            SELECT 
                l.LoanID as id,
                bi.ItemID as book_instance_id,
                b.Title as book_title,
                b.Author as book_author,
                l.LoanDate as borrow_date,
                l.ReturnDate as return_date,
                'borrowed' as status,
                DATEDIFF(CURDATE(), l.ReturnDate) as days_overdue
            FROM Loan l
            JOIN BookItem bi ON l.ItemID = bi.ItemID
            JOIN Book b ON bi.BookID = b.BookID
            WHERE l.UserID = ? AND l.ReturnDate > CURDATE()
            ORDER BY l.LoanDate DESC
        `, [userId]);

        const currentBorrowings = currentBorrowingsResult[0].map(borrowing => ({
            id: borrowing.id,
            book_instance_id: borrowing.book_instance_id,
            book_title: borrowing.book_title,
            book_author: borrowing.book_author,
            borrow_date: borrowing.borrow_date.toISOString().split('T')[0],
            return_date: borrowing.return_date.toISOString().split('T')[0],
            status: borrowing.status,
            days_overdue: borrowing.days_overdue > 0 ? borrowing.days_overdue : 0
        }));

        // 과거 대출 기록 (반납 완료된 도서)
        const pastBorrowingsResult = await db.query(`
            SELECT 
                l.LoanID as id,
                bi.ItemID as book_instance_id,
                b.Title as book_title,
                b.Author as book_author,
                l.LoanDate as borrow_date,
                l.ReturnDate as return_date,
                'returned' as status,
                0 as days_overdue
            FROM Loan l
            JOIN BookItem bi ON l.ItemID = bi.ItemID
            JOIN Book b ON bi.BookID = b.BookID
            WHERE l.UserID = ? AND l.ReturnDate <= CURDATE()
            ORDER BY l.LoanDate DESC
            LIMIT 20
        `, [userId]);

        const pastBorrowings = pastBorrowingsResult[0].map(borrowing => ({
            id: borrowing.id,
            book_instance_id: borrowing.book_instance_id,
            book_title: borrowing.book_title,
            book_author: borrowing.book_author,
            borrow_date: borrowing.borrow_date.toISOString().split('T')[0],
            return_date: borrowing.return_date.toISOString().split('T')[0],
            status: borrowing.status,
            days_overdue: 0
        }));

        const allBorrowings = [...currentBorrowings, ...pastBorrowings];

        res.render('pages/borrowings', {
            title: 'My Borrowing History',
            borrowings: allBorrowings,
            message: req.query.message
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getBorrowingsPage
};