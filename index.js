require('dotenv').config()
const express = require('express')
const cors = require('cors')
const port = 5000
const app = express()
app.use(cors())
app.use(express.json())
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')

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
    const userCollections = database.collection('user')
    const applicationCollections = database.collection('applications')
    const plansCollections = database.collection('plans')
    const subscriptionsCollection = database.collection('subscriptions')

    // Added a leading slash to the route path
    app.get('/api/users', async (req, res) => {
      const cursor = userCollections.find().skip(3)
      const result = await cursor.toArray()
      res.send(result)
    })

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

    app.get('/api/jobs/:id', async (req, res) => {
      const id = req.params.id
      const query = {
        _id: new ObjectId(id)
      }
      const result = await jobCollections.findOne(query)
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

    // application related api
    app.get('/api/applications', async (req, res) => {
      const query = {}
      if (req.query.applicantId) {
        query.applicantId = req.query.applicantId
      }
      if (req.query.jobId) {
        query.jobId = req.query.jobId
      }
      const cursor = applicationCollections.find(query)
      const result = await cursor.toArray()
      res.send(result)
    })

    app.post('/api/applications', async (req, res) => {
      const appication = req.body
      const result = await applicationCollections.insertOne(appication)
      res.send(result)
    })

    // company related api
    app.get('/api/companies', async (req, res) => {
      const cursor = companyCollections.find()
      const result = await cursor.toArray()
      res.send(result)
    })

    app.get('/api/my/companies', async (req, res) => {
      const query = {}
      if (req.query.recruiterId) {
        query.recruiterId = req.query.recruiterId
      }
      const result = await companyCollections.findOne(query)
      res.send(result || {})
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

    // plans api

    app.get('/api/plans', async (req, res) => {
      const query = {}
      if (req.query.planId) {
        query.planId = req.query.planId
      }
      const plan = await plansCollections.findOne(query)
      res.send(plan)
    })

    // subscription related api

    app.post('/api/subscriptions', async (req, res) => {
      const data = req.body
      const subsInfo = {
        ...data,
        createdAt: new Date()
      }
      const result = await subscriptionsCollection.insertOne(subsInfo)

      const filter = { email: data.email }

      const updateDocument = {
        $set: {
          plan: data.planId
        }
      }

      const updatedResult = await userCollections.updateOne(
        filter,
        updateDocument
      )
      res.send(updatedResult)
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
