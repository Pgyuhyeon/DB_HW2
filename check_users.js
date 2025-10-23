const db = require('./config/db');

const checkUsers = async () => {
    try {
        console.log('=== 사용자 목록 ===');
        const users = await db.query('SELECT * FROM User');
        console.log(users[0]);
        
        console.log('\n=== 사용자 수 ===');
        console.log(`총 ${users[0].length}명의 사용자가 있습니다.`);
        
    } catch (err) {
        console.error('오류:', err);
    } finally {
        db.pool.end();
    }
};

checkUsers();
