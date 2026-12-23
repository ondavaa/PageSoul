import {chromium} from 'playwright';
const b=await chromium.launch({channel:'chrome'});const p=await b.newPage({viewport:{width:1440,height:900}});
p.setDefaultTimeout(5000);const btn=n=>p.getByRole('button',{name:n,exact:true}).first();const field=n=>p.getByLabel(n,{exact:true}).first();
try{await p.goto(process.argv[2]||'http://127.0.0.1:4191/PageSoul/');await btn('Регистрация').click();
await field('Электронная почта').fill('bad');await field('Пароль').fill('123');await field('Повторите пароль').fill('456');await btn('Создать аккаунт').click();await p.getByText('Введите корректный адрес электронной почты.',{exact:true}).waitFor();console.log('email validation PASS');
await field('Электронная почта').fill('test@example.com');await field('Пароль').fill('12345678');await field('Повторите пароль').fill('87654321');await btn('Создать аккаунт').click();await p.getByText('Пароли не совпадают.',{exact:true}).waitFor();console.log('password validation PASS');
}finally{await b.close()}
