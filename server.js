
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcrypt'); 
const nodemailer = require('nodemailer'); 
const crypto = require('crypto');

const app = express();

app.use(express.static("public"));
app.use(cors({ origin: '*' }));
app.use(express.json());


const pool = new Pool({
  user: 'postgres',          
  host: 'localhost',
  database: 'medinet',      
  password: 'admin123',          
  port: 5432,                
});

app.get('/', (req, res) => {
  res.send('Servidor de Medinet activo ✅');
});

app.post('/registro', async (req, res) => {
  try {
    console.log("📩 Datos recibidos en /registro:", req.body);
    const { cedula, nombre, correo, telefono, fechaNacimiento, password, rol, especialidad } = req.body;

    if (!cedula || !nombre || !correo || !fechaNacimiento || !password) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);

    const idRol = rol ? rol : 3;

    const esMedico = idRol == 2; 

    if (esMedico && !especialidad) {
      return res.status(400).json({ error: 'La especialidad es obligatoria para los médicos' });
    }

    if (!esMedico && especialidad) {
      return res.status(400).json({ error: 'Solo los médicos pueden tener una especialidad' });
    }

    const result = await pool.query(
      `INSERT INTO usuarios (cedula, nombre, correo, telefono, fecha_nacimiento, password, id_rol, especialidad)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, nombre, correo, id_rol, especialidad`,
      [cedula, nombre, correo, telefono, fechaNacimiento, hashedPassword, idRol, especialidad || null]
    );

    res.status(201).json({
      message: 'Usuario registrado con éxito 🎉',
      usuario: result.rows[0]
    });

  } catch (error) {
    console.error('❌ Error al registrar usuario:', error);

    if (error.code === '23505') {
      res.status(400).json({ error: 'El usuario o correo ya está registrado' });
    } else if (error.code === '23514') {
      res.status(400).json({ error: 'Solo los médicos pueden tener especialidad' });
    } else {
      res.status(500).json({ error: 'Error interno del servidor' });
    }
  }
});

app.post('/login', async (req, res) => {
  try {
    const { correo, password } = req.body;

    const result = await pool.query('SELECT * FROM usuarios WHERE correo = $1', [correo]);

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Correo no registrado' });
    }

    const usuario = result.rows[0];

    const validPassword = await bcrypt.compare(password, usuario.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Contraseña incorrecta' });
    }

    const rolResult = await pool.query('SELECT nombre FROM roles WHERE id = $1', [usuario.id_rol]);
    const rol = rolResult.rows[0]?.nombre || 'paciente';

    res.json({
      message: 'Inicio de sesión exitoso',
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol
      }
    });

  } catch (error) {
    console.error('❌ Error en inicio de sesión:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

app.post('/forgot-password', async (req, res) => {
  const { correo } = req.body;
  try {
    const userResult = await pool.query('SELECT * FROM usuarios WHERE correo = $1', [correo]);
    if (userResult.rowCount === 0)
      return res.status(404).json({ message: 'No existe usuario con ese correo.' });

    const token = crypto.randomBytes(20).toString('hex');
    const expiration = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      'UPDATE usuarios SET reset_token = $1, reset_token_expiration = $2 WHERE correo = $3',
      [token, expiration, correo]
    );

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'juan.gordillo01@uceva.edu.co', 
        pass: 'csvz mmaf fnsc hckk', 
      },
    });

    const resetUrl = `http://localhost:3000/reestablecer.html?token=${token}`;

    await transporter.sendMail({
      from: '"Soporte Medinet" <juan.gordillo01@uceva.edu.co>',
      to: correo,
      subject: 'Recuperación de contraseña - Medinet',
      html: `
        <h3>Recuperación de contraseña</h3>
        <p>Haz clic en el siguiente enlace para restablecer tu contraseña:</p>
        <a href="${resetUrl}" target="_blank">${resetUrl}</a>
        <p><small>Este enlace expira en 15 minutos.</small></p>
      `,
    });

    res.json({ message: 'Correo de recuperación enviado con éxito 📩' });
  } catch (error) {
    console.error('❌ Error en /forgot-password:', error);
    res.status(500).json({ message: 'Error al procesar la solicitud.' });
  }
});

app.post('/reset-password/:token', async (req, res) => {
  const { token } = req.params;
  const { nuevaPassword } = req.body;

  try {
    const result = await pool.query(
      'SELECT * FROM usuarios WHERE reset_token = $1 AND reset_token_expiration > NOW()',
      [token]
    );

    if (result.rowCount === 0)
      return res.status(400).json({ message: 'Token inválido o expirado.' });

    const hashedPassword = await bcrypt.hash(nuevaPassword, 10);

    await pool.query(
      `UPDATE usuarios 
       SET password = $1, reset_token = NULL, reset_token_expiration = NULL 
       WHERE reset_token = $2`,
      [hashedPassword, token]
    );

    res.json({ message: 'Contraseña restablecida correctamente ✅' });
  } catch (error) {
    console.error('❌ Error en /reset-password:', error);
    res.status(500).json({ message: 'Error al restablecer la contraseña.' });
  }
});

app.get('/usuarios', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.nombre, u.correo, u.telefono, r.nombre AS rol
      FROM usuarios u
      JOIN roles r ON u.id_rol = r.id
      ORDER BY u.id ASC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error al obtener usuarios:', error);
    res.status(500).json({ error: 'Error al obtener usuarios' });
  }
});

app.get('/medicos', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.nombre, u.especialidad, r.nombre AS rol
      FROM usuarios u
      JOIN roles r ON u.id_rol = r.id
      WHERE u.id_rol::integer = 2
      ORDER BY u.nombre ASC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('❌ Error al obtener médicos:', error);
    res.status(500).json({ error: 'Error al obtener médicos' });
  }
});

app.get('/especialidades', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, nombre FROM especialidades ORDER BY nombre ASC');
    res.json(result.rows);
  } catch (error) {
    console.error('❌ Error al obtener especialidades:', error);
    res.status(500).json({ error: 'Error al obtener especialidades' });
  }
});

// Crear usuario
app.post('/usuarios', async (req, res) => {
  try {
    const { cedula, nombre, correo, telefono, fecha_nacimiento, password, id_rol } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO usuarios (cedula, nombre, correo, telefono, fecha_nacimiento, password, id_rol)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, nombre, correo`,
      [cedula, nombre, correo, telefono, fecha_nacimiento, hashedPassword, id_rol]
    );

    res.status(201).json({ message: 'Usuario creado correctamente', usuario: result.rows[0] });
  } catch (error) {
    console.error('❌ Error al crear usuario:', error);
    res.status(500).json({ error: 'Error al crear usuario' });
  }
});

// Actualizar usuario
app.put("/usuarios/:id", async (req, res) => {
  const id = req.params.id;
  const { nombre, correo, telefono, rol, especialidad } = req.body;

  try {
    let idRol;
    if (!isNaN(rol)) {
      idRol = parseInt(rol);
    } else {
      const rolResult = await pool.query("SELECT id FROM roles WHERE LOWER(nombre) = LOWER($1)", [rol]);
      if (rolResult.rowCount === 0) {
        return res.status(400).json({ error: "Rol no válido" });
      }
      idRol = rolResult.rows[0].id;
    }

    //Validar especialidad para el rol medico
    const esMedico = idRol === 2;

    if (esMedico && !especialidad) {
      return res.status(400).json({ error: "La especialidad es obligatoria para los médicos" });
    }
    if (!esMedico && especialidad) {
      return res.status(400).json({ error: "Solo los médicos pueden tener una especialidad" });
    }

    // Actualizar usuario
    const result = await pool.query(
      `UPDATE usuarios 
       SET nombre = $1, correo = $2, telefono = $3, id_rol = $4, especialidad = $5
       WHERE id = $6 
       RETURNING id, nombre, correo, telefono, id_rol, especialidad`,
      [nombre, correo, telefono, idRol, esMedico ? especialidad : null, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    //Obtener el nombre del rol
    const rolNombre = await pool.query("SELECT nombre FROM roles WHERE id = $1", [idRol]);

    res.json({
      message: "Usuario actualizado correctamente ✅",
      usuario: {
        ...result.rows[0],
        rol: rolNombre.rows[0].nombre
      }
    });

  } catch (error) {
    console.error("❌ Error al actualizar usuario:", error);
    res.status(500).json({ error: "Error al actualizar el usuario" });
  }
});

app.delete("/usuarios/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const result = await pool.query("DELETE FROM usuarios WHERE id = $1 RETURNING id", [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    res.json({ message: "Usuario eliminado correctamente 🗑️" });
  } catch (error) {
    console.error("❌ Error al eliminar usuario:", error);
    res.status(500).json({ error: "Error al eliminar usuario" });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ Servidor ejecutándose en http://localhost:${PORT}`);
});
