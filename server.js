require('dotenv').config();
const express = require('express');
const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());

app.use('/auth', require('./routes/auth'));

app.use('/users', require('./routes/users'));
app.use('/tickets', require('./routes/tickets'));
app.use('/', require('./routes/comments'));

app.listen(port, () => 
    console.log('Server started on port', port)
);