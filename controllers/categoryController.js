const db = require('../config/db');

const getCategoriesPage = async (req, res, next) => {
    try {
        // 카테고리 목록과 각 카테고리의 도서 수 가져오기
        const categoriesResult = await db.query(`
            SELECT 
                c.CategoryID as id,
                c.CategoryName as name,
                COUNT(bc.BookID) as book_count
            FROM Category c
            LEFT JOIN BookCategory bc ON c.CategoryID = bc.CategoryID
            GROUP BY c.CategoryID, c.CategoryName
            ORDER BY c.CategoryName
        `);

        const categories = categoriesResult[0];

        res.render('pages/categories', {
            title: 'Category Management',
            categories: categories,
            message: req.query.message
        });
    } catch (err) {
        next(err);
    }
};

const postDeleteCategory = async (req, res, next) => {
    const categoryId = Number(req.params.id);
    try {
        // 해당 카테고리에 연결된 도서가 있는지 확인
        const booksInCategoryResult = await db.query(
            'SELECT COUNT(*) as count FROM BookCategory WHERE CategoryID = ?',
            [categoryId]
        );

        const bookCount = booksInCategoryResult[0][0].count;

        if (bookCount > 0) {
            // 도서에서 해당 카테고리 연결만 제거
            await db.query(
                'DELETE FROM BookCategory WHERE CategoryID = ?',
                [categoryId]
            );
        }

        // 카테고리 삭제
        await db.query(
            'DELETE FROM Category WHERE CategoryID = ?',
            [categoryId]
        );

        res.redirect('/categories?message=카테고리가 성공적으로 삭제되었습니다.');
    } catch (err) {
        console.error('Delete category error:', err);
        res.redirect('/categories?error=카테고리 삭제 중 오류가 발생했습니다.');
    }
};

module.exports = {
    getCategoriesPage,
    postDeleteCategory
};