import express from 'express';

const PORT = process.env.PORT || 3000;

const app = express();

app.all(/.*/,
    (req, res) => {
        console.log(req);
        res.status(200).json({body: 'Hello World!'});
    }
)

app.listen(PORT, () => {
  console.log('Listening on port', PORT);
});