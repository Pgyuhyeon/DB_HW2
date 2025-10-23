const db = require('../config/db');

const getChartsPage = async (req, res, next) => {
    let selectedCategoryId = req.query.categoryId ? Number(req.query.categoryId) : null;

    try {
        // 1. 카테고리 목록 가져오기
        const categoriesResult = await db.query('SELECT CategoryID as id, CategoryName as name FROM Category ORDER BY CategoryName');
        const categories = categoriesResult[0]; // 실제 데이터만 추출
        console.log('Categories:', categories);

        // 2. 모든 도서 가져오기
        const booksResult = await db.query('SELECT BookID, Title, Author FROM Book');
        const books = booksResult[0]; // 실제 데이터만 추출
        console.log('Books:', books);

        // 3. 도서-카테고리 관계 가져오기
        const bookCategoriesResult = await db.query('SELECT BookID, CategoryID FROM BookCategory');
        const bookCategories = bookCategoriesResult[0]; // 실제 데이터만 추출
        console.log('BookCategories:', bookCategories);

        // 4. 대출 기록 가져오기
        const loansResult = await db.query('SELECT ItemID FROM Loan');
        const loans = loansResult[0]; // 실제 데이터만 추출
        console.log('Loans:', loans);

        // 5. 도서 아이템 가져오기
        const bookItemsResult = await db.query('SELECT ItemID, BookID FROM BookItem');
        const bookItems = bookItemsResult[0]; // 실제 데이터만 추출
        console.log('BookItems:', bookItems);

        // 6. 간단한 로직으로 인기 도서 계산
        const popularBooks = [];
        
        for (let book of books) {
            // 이 도서의 대출 횟수 계산
            let borrowCount = 0;
            for (let item of bookItems) {
                if (item.BookID === book.BookID) {
                    for (let loan of loans) {
                        if (loan.ItemID === item.ItemID) {
                            borrowCount++;
                        }
                    }
                }
            }

            // 이 도서의 카테고리 찾기
            let categoriesForBook = [];
            for (let bc of bookCategories) {
                if (bc.BookID === book.BookID) {
                    for (let cat of categories) {
                        if (cat.id === bc.CategoryID) {
                            categoriesForBook.push(cat.name);
                        }
                    }
                }
            }

            popularBooks.push({
                title: book.Title,
                author: book.Author,
                categories: categoriesForBook.join(', '),
                borrow_count: borrowCount
            });
        }

        // 대출 횟수 순으로 정렬
        popularBooks.sort((a, b) => b.borrow_count - a.borrow_count);
        console.log('Popular Books:', popularBooks);

        // 7. 카테고리별 도서 계산
        let popularBooksByCategory = {};
        
        if (selectedCategoryId) {
            const categoryName = categories.find(cat => cat.id === selectedCategoryId)?.name || 'Unknown';
            popularBooksByCategory[categoryName] = popularBooks.filter(book => 
                book.categories.includes(categoryName)
            );
        } else {
            // 기본적으로 첫 번째 카테고리 선택
            if (categories.length > 0) {
                selectedCategoryId = categories[0].id;
                const categoryName = categories[0].name;
                popularBooksByCategory[categoryName] = popularBooks.filter(book => 
                    book.categories.includes(categoryName)
                );
            }
        }

        // 월별 대출 통계 추가
        const monthlyStatsResult = await db.query(`
            SELECT 
                DATE_FORMAT(LoanDate, '%Y-%m') as month,
                COUNT(*) as loan_count
            FROM Loan
            WHERE LoanDate >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(LoanDate, '%Y-%m')
            ORDER BY month DESC
            LIMIT 12
        `);
        const monthlyStats = monthlyStatsResult[0];

        // 연체자 통계 추가
        const overdueStatsResult = await db.query(`
            SELECT 
                COUNT(DISTINCT l.UserID) as overdue_users,
                COUNT(*) as overdue_books,
                AVG(DATEDIFF(CURDATE(), l.ReturnDate)) as avg_overdue_days
            FROM Loan l
            WHERE l.ReturnDate < CURDATE()
        `);
        const overdueStats = overdueStatsResult[0][0];

        res.render('pages/charts', {
            title: 'Charts',
            popularBooks: popularBooks,
            popularBooksByCategory: popularBooksByCategory,
            categories: categories,
            selectedCategoryId,
            monthlyStats: monthlyStats,
            overdueStats: overdueStats
        });
    } catch (err) {
        next(err);
    }
};

const getStatisticsPage = async (req, res, next) => {
    try {
        // 월별 대출 통계
        const monthlyStatsResult = await db.query(`
            SELECT 
                DATE_FORMAT(LoanDate, '%Y-%m') as month,
                COUNT(*) as loan_count
            FROM Loan
            WHERE LoanDate >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
            GROUP BY DATE_FORMAT(LoanDate, '%Y-%m')
            ORDER BY month DESC
            LIMIT 12
        `);
        const monthlyStats = monthlyStatsResult[0];

        // 연체자 통계
        const overdueStatsResult = await db.query(`
            SELECT 
                COUNT(DISTINCT l.UserID) as overdue_users,
                COUNT(*) as overdue_books,
                AVG(DATEDIFF(CURDATE(), l.ReturnDate)) as avg_overdue_days
            FROM Loan l
            WHERE l.ReturnDate < CURDATE()
        `);
        const overdueStats = overdueStatsResult[0][0];

        res.render('pages/statistics', {
            title: 'Library Statistics',
            monthlyStats: monthlyStats,
            overdueStats: overdueStats
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getChartsPage,
    getStatisticsPage
};