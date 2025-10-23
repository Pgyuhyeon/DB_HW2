const db = require('../config/db');

const getUsersPage = async (req, res, next) => {
    const { searchBy, query } = req.query;

    try {
        let sql = `
            SELECT 
                u.UserID as id,
                u.UserID as username,
                CASE WHEN u.IsAdmin = TRUE THEN 'admin' ELSE 'user' END as role,
                u.RegistrationCode,
                u.OverdueFlag,
                COUNT(l.LoanID) as total_loans,
                SUM(CASE WHEN l.ReturnDate > CURDATE() THEN 1 ELSE 0 END) as current_loans
            FROM User u
            LEFT JOIN Loan l ON u.UserID = l.UserID
        `;

        let whereConditions = [];
        let params = [];

        // 검색 조건 추가
        if (query && searchBy) {
            switch (searchBy) {
                case 'username':
                    whereConditions.push('u.UserID LIKE ?');
                    params.push(`%${query}%`);
                    break;
                case 'role':
                    if (query === 'admin') {
                        whereConditions.push('u.IsAdmin = TRUE');
                    } else if (query === 'user') {
                        whereConditions.push('u.IsAdmin = FALSE');
                    }
                    break;
                case 'overdue':
                    if (query === 'true') {
                        whereConditions.push('u.OverdueFlag = TRUE');
                    } else if (query === 'false') {
                        whereConditions.push('u.OverdueFlag = FALSE');
                    }
                    break;
            }
        }

        if (whereConditions.length > 0) {
            sql += ' WHERE ' + whereConditions.join(' AND ');
        }

        sql += ' GROUP BY u.UserID, u.IsAdmin, u.RegistrationCode, u.OverdueFlag ORDER BY u.UserID';

        const usersResult = await db.query(sql, params);
        const users = usersResult[0];

        res.render('pages/users', {
            title: 'User Management',
            users: users,
            searchBy: searchBy,
            query: query
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getUsersPage
};