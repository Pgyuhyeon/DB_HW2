const db = require('../config/db');
const adminCode = '2022000037' // 관리자 가입 코드 (학번)

const getLoginPage = (req, res) => {
    const message = req.query.message;
    res.render('pages/login', { title: 'Login', message });
};

const getRegisterPage = (req, res) => {
    res.render('pages/register', { title: 'Register' });
};

const logoutAndGetHomePage = (req, res, next) => {
    req.session.destroy(err => {
        if (err) {
            return next(err);
        }
        res.redirect('/');
    });
};

const postLogin = async (req, res, next) => {
    const { username, password } = req.body;
    try {
        // 사용자 정보 조회
        const users = await db.query('SELECT * FROM User WHERE UserID = ?', [username]);
        
        if (users[0].length === 0) {
            return res.render('pages/login', { 
                title: 'Login', 
                error: '존재하지 않는 사용자입니다.' 
            });
        }

        const user = users[0][0];
        
        // 비밀번호 확인 (간단한 비교, 실제로는 해시 비교해야 함)
        if (user.Password !== password) {
            return res.render('pages/login', { 
                title: 'Login', 
                error: '비밀번호가 올바르지 않습니다.' 
            });
        }

        // 세션에 사용자 정보 저장
        req.session.userId = user.UserID;
        req.session.username = user.UserID;
        req.session.role = user.IsAdmin ? 'admin' : 'user';
        req.session.isAdmin = user.IsAdmin;
        
        res.redirect('/');
    } catch (err) {
        console.error('Login error:', err);
        return res.render('pages/login', { 
            title: 'Login', 
            error: '로그인 중 오류가 발생했습니다.' 
        });
    }
};

const postRegister = async (req, res, next) => {
    const { username, password, role, admin_code } = req.body;

    try {
        // 입력값 검증
        if (!username || !password) {
            return res.render('pages/register', { 
                title: 'Register', 
                error: '사용자명과 비밀번호를 입력해주세요.' 
            });
        }

        // 관리자 가입인 경우 코드 확인
        if (role === 'admin') {
            if (!admin_code || admin_code !== adminCode) {
                return res.render('pages/register', { 
                    title: 'Register', 
                    error: '관리자 가입 코드가 올바르지 않습니다.' 
                });
            }
        }

        // 중복 사용자 확인
        const existingUsers = await db.query('SELECT * FROM User WHERE UserID = ?', [username]);
        if (existingUsers[0].length > 0) {
            return res.render('pages/register', { 
                title: 'Register', 
                error: '이미 존재하는 사용자명입니다.' 
            });
        }

        // 사용자 등록
        const isAdmin = role === 'admin';
        const registrationCode = isAdmin ? `ADMIN${Math.floor(Math.random() * 1000)}` : `USER${Math.floor(Math.random() * 1000)}`;
        
        await db.query(
            'INSERT INTO User (UserID, Password, IsAdmin, RegistrationCode, OverdueFlag) VALUES (?, ?, ?, ?, FALSE)',
            [username, password, isAdmin, registrationCode]
        );

        res.redirect('/login?message=회원가입이 완료되었습니다.');
    } catch (err) {
        console.error('Register error:', err);
        return res.render('pages/register', { 
            title: 'Register', 
            error: '회원가입 중 오류가 발생했습니다.' 
        });
    }
};

module.exports = {
    getLoginPage,
    getRegisterPage,
    logoutAndGetHomePage,
    postLogin,
    postRegister,
};