require('dotenv').config()
const express = require('express')
const cors = require('cors')
const port = 5000
const app = express()
app.use(cors())
app.use(express.json())
const { MongoClient, ServerApiVersion } = require('mongodb')

app.get('/', (req, res) => {
  res.send('Hello World!')
})

const uri = process.env.MONGO_DB_URI

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true
  }
})

async function run () {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect()
    // Send a ping to confirm a successful connection
    const database = client.db('hireloop-db')
    const jobCollections = database.collection('jobs')
    const companyCollections = database.collection('companies')

    app.get('/api/jobs', async (req, res) => {
      const query = {}
      if (req.query.companyId) {
        query.companyId = req.query.companyId
      }
      if (req.query.status) {
        query.status = req.query.status
      }
      const cursor = jobCollections.find(query)
      const result = await cursor.toArray()
      res.send(result)
    })

    app.post('/api/jobs', (req, res) => {
      // Handle job creation logic here
      const job = req.body
      const newjob = {
        ...job,
        createdAt: new Date()
      }
      const result = jobCollections.insertOne(newjob)
      res.send(result)
    })

    // company related api

    app.get('/api/my/companies', async (req, res) => {
      const query = {}
      if (req.query.recruiterId) {
        query.recruiterId = req.query.recruiterId
      }
      const result = await companyCollections.findOne(query)
      res.send(result)
    })

    app.post('/api/companies', (req, res) => {
      const company = req.body
      const newcompany = {
        ...company,
        createdAt: new Date()
      }
      const result = companyCollections.insertOne(newcompany)
      res.send(result)
    })

    await client.db('admin').command({ ping: 1 })
    console.log(
      'Pinged your deployment. You successfully connected to MongoDB!'
    )
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir)

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
