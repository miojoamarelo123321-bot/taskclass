const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Conecta e cria o banco de dados SQLite real
const db = new sqlite3.Database('./taskclass.db', (err) => {
    if (err) console.error('Erro ao abrir banco:', err.message);
    else console.log('📦 Banco de dados SQLite conectado!');
});

// Criação das tabelas
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS tarefas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        serie TEXT NOT NULL,
        materia TEXT NOT NULL,
        titulo TEXT NOT NULL,
        data TEXT NOT NULL,
        descricao TEXT NOT NULL,
        checklistModelo TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS checklist_aluno (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        aluno_email TEXT NOT NULL,
        tarefa_id INTEGER NOT NULL,
        item_index INTEGER NOT NULL,
        UNIQUE(aluno_email, tarefa_id, item_index)
    )`);

    db.get("SELECT COUNT(*) AS total FROM tarefas", (err, row) => {
        if (row && row.total === 0) {
            db.run(`INSERT INTO tarefas (serie, materia, titulo, data, descricao, checklistModelo) 
                    VALUES (?, ?, ?, ?, ?, ?)`, [
                '3ano',
                'Orientação de TCC',
                'Entrega Final da Documentação e Código',
                '2026-11-28',
                'Apresentar o sistema TaskClass Full-Stack para a banca.',
                JSON.stringify(['Revisar formatação ABNT', 'Demonstrar banco de dados SQLite'])
            ]);
        }
    });
});

// ROTAS DA API
app.get('/api/tarefas/:serie', (req, res) => {
    const { serie } = req.params;
    db.all("SELECT * FROM tarefas WHERE serie = ? ORDER BY data ASC", [serie], (err, rows) => {
        if (err) return res.status(500).json({ erro: err.message });
        const formatadas = rows.map(r => ({
            ...r,
            checklistModelo: r.checklistModelo ? JSON.parse(r.checklistModelo) : []
        }));
        res.json(formatadas);
    });
});

app.post('/api/tarefas', (req, res) => {
    const { perfil, serie, materia, titulo, data, descricao, checklistModelo } = req.body;
    
    if (perfil !== 'gestao') {
        return res.status(403).json({ erro: 'Acesso negado.' });
    }

    const checklistJSON = JSON.stringify(checklistModelo || []);
    db.run(
        `INSERT INTO tarefas (serie, materia, titulo, data, descricao, checklistModelo) VALUES (?, ?, ?, ?, ?, ?)`,
        [serie, materia, titulo, data, descricao, checklistJSON],
        function (err) {
            if (err) return res.status(500).json({ erro: err.message });
            res.status(201).json({ id: this.lastID, mensagem: 'Tarefa salva no banco!' });
        }
    );
});

app.delete('/api/tarefas/:id', (req, res) => {
    const { id } = req.params;
    const { perfil } = req.body;

    if (perfil !== 'gestao') {
        return res.status(403).json({ erro: 'Acesso negado.' });
    }

    db.run("DELETE FROM tarefas WHERE id = ?", [id], function (err) {
        if (err) return res.status(500).json({ erro: err.message });
        res.json({ mensagem: 'Tarefa excluída!' });
    });
});

app.get('/api/checklist/:email', (req, res) => {
    const { email } = req.params;
    db.all("SELECT tarefa_id, item_index FROM checklist_aluno WHERE aluno_email = ?", [email], (err, rows) => {
        if (err) return res.status(500).json({ erro: err.message });
        res.json(rows);
    });
});

app.post('/api/checklist', (req, res) => {
    const { aluno_email, tarefa_id, item_index } = req.body;
    db.run(
        "INSERT OR IGNORE INTO checklist_aluno (aluno_email, tarefa_id, item_index) VALUES (?, ?, ?)",
        [aluno_email, tarefa_id, item_index],
        function (err) {
            if (err) return res.status(500).json({ erro: err.message });
            res.json({ mensagem: 'Salvo!' });
        }
    );
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor TaskClass rodando em: http://localhost:${PORT}`);
});