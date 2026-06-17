require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')

const port = process.env.PORT || 5000
const app = express()

// Middleware Configuration Matrix
app.use(cors())
app.use(express.json())

app.get('/', (req, res) => {
  res.send('HireLoop backend operational engine.')
})

const uri = process.env.MONGO_DB_URI

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true
  }
})

async function run () {
  try {
    await client.connect()

    const database = client.db('hireloop-db')
    const jobCollections = database.collection('jobs')
    const companyCollections = database.collection('companies')
    const userCollections = database.collection('user')
    const applicationCollections = database.collection('applications')
    const plansCollections = database.collection('plans')
    const subscriptionsCollection = database.collection('subscriptions')
    const sessionCollection = database.collection('session')

    // --- MIDDLEWARE SYSTEM ENGINE ---

    const verifyToken = async (req, res, next) => {
      try {
        const authHeader = req.headers?.authorization
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return res
            .status(401)
            .send({ message: 'Unauthorized access: Missing token payload.' })
        }

        const token = authHeader.split(' ')[1]
        const session = await sessionCollection.findOne({ token: token })

        if (!session) {
          return res.status(401).send({
            message: 'Unauthorized access: Invalid or expired session profile.'
          })
        }

        // FIX 1: Explicitly convert session string references back into MongoDB Native ObjectIds
        const userQuery = { _id: new ObjectId(session.userId) }
        const user = await userCollections.findOne(userQuery)

        if (!user) {
          return res.status(401).send({
            message: 'Unauthorized access: User workspace assignment not found.'
          })
        }

        req.user = user
        next()
      } catch (err) {
        console.error('Token structural verification failed:', err)
        return res
          .status(401)
          .send({ message: 'Unauthorized access processing transaction.' })
      }
    }

    const verfySeeker = async (req, res, next) => {
      if (!req.user || req.user.role !== 'seeker') {
        return res.status(403).send({
          message: 'Forbidden access: Seeker permission layer required.'
        })
      }
      next()
    }

    const verifyAdmin = async (req, res, next) => {
      if (!req.user || req.user.role !== 'admin') {
        return res.status(403).send({
          message: 'Forbidden access: Admin permission layer required.'
        })
      }
      next()
    }

    const verifRecruiter = async (req, res, next) => {
      if (!req.user || req.user.role !== 'recruiter') {
        return res.status(403).send({
          message: 'Forbidden access: Recruiter permission layer required.'
        })
      }
      next()
    }

    // --- USERS API VERTICAL ---

    // Protected endpoint ensuring only platform administrators can query user rosters
    app.get('/api/users', verifyToken, verifyAdmin, async (req, res) => {
      try {
        const cursor = userCollections.find()
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.patch('/api/users/:id', verifyToken, verifyAdmin, async (req, res) => {
      try {
        const id = req.params.id
        const updateData = req.body
        const filter = { _id: new ObjectId(id) }

        const updateDoc = { $set: {} }
        if (updateData.role) updateDoc.$set.role = updateData.role
        if (updateData.status) updateDoc.$set.status = updateData.status
        updateDoc.$set.updatedAt = new Date()

        const result = await userCollections.updateOne(filter, updateDoc)
        res.send(result)
      } catch (err) {
        res.status(400).send({
          error: true,
          message: 'Invalid user structural query parameters.'
        })
      }
    })

    // --- JOBS API VERTICAL ---
    app.get('/api/jobs', async (req, res) => {
      console.log('server side q', req.query)
      try {
        const query = {}

        // Job filter related query
        if (req.query.search) {
          query.$or = [
            { jobTitle: { $regex: req.query.search, $options: 'i' } },
            { companyName: { $regex: req.query.search, $options: 'i' } }
          ]
        }
        if (req.query.jobType && req.query.jobType !== 'all') {
          query.jobType = req.query.jobType
        }
        if (req.query.jobCategory && req.query.jobCategory !== 'all') {
          query.jobCategory = req.query.jobCategory
        }
        if (req.query.isRemote) {
          query.isRemote =
            req.query.isRemote === 'true' || req.query.isRemote === true
        }

        if (req.query.companyId) query.companyId = req.query.companyId
        if (req.query.status) query.status = req.query.status

        // Get total count matching this specific query before skipping/limiting
        const totalJobs = await jobCollections.countDocuments(query)

        // Pagination configuration
        const page = parseInt(req.query.page) || 1
        const perPage = parseInt(req.query.perPage) || 12

        // FIXED: Parentheses added to secure the mathematical order of operations
        const skipItems = (page - 1) * perPage

        const cursor = jobCollections.find(query).skip(skipItems).limit(perPage)

        const jobs = await cursor.toArray()

        // FIXED: Return an object containing pagination metadata alongside rows
        res.send({
          jobs,
          totalJobs,
          totalPages: Math.ceil(totalJobs / perPage),
          currentPage: page
        })
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.get('/api/jobs/:id', async (req, res) => {
      try {
        const id = req.params.id
        const query = { _id: new ObjectId(id) }
        const result = await jobCollections.findOne(query)
        res.send(result)
      } catch (err) {
        res.status(500).send({
          error: true,
          message: 'Invalid or non-existent Job ID format.'
        })
      }
    })

    app.post('/api/jobs', verifyToken, verifRecruiter, async (req, res) => {
      try {
        const job = req.body
        const newjob = {
          ...job,
          createdAt: new Date()
        }
        const result = await jobCollections.insertOne(newjob)
        res.status(201).send(result)
      } catch (err) {
        res.status(400).send({ error: true, message: err.message })
      }
    })

    // --- APPLICATIONS API VERTICAL ---
    app.get('/api/applications', verifyToken, async (req, res) => {
      try {
        const query = {}

        // FIX 2: Corrected conditional check to block cross-profile data leakage safely
        if (req.query.applicantId) {
          if (
            req.user._id.toString() !== req.query.applicantId &&
            req.user.role !== 'admin'
          ) {
            return res.status(403).send({
              message:
                'Forbidden access: Unauthorized profile data lookup request.'
            })
          }
          query.applicantId = req.query.applicantId
        }

        if (req.query.jobId) query.jobId = req.query.jobId

        const cursor = applicationCollections.find(query)
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.post(
      '/api/applications',
      verifyToken,
      verfySeeker,
      async (req, res) => {
        try {
          const application = req.body
          const result = await applicationCollections.insertOne({
            ...application,
            appliedAt: new Date()
          })
          res.status(201).send(result)
        } catch (err) {
          res.status(400).send({ error: true, message: err.message })
        }
      }
    )

    // --- COMPANIES API VERTICAL ---
    app.get('/api/companies', verifyToken, verifyAdmin, async (req, res) => {
      try {
        const cursor = companyCollections.find()
        const result = await cursor.toArray()
        res.send(result)
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.get('/api/my/companies', verifyToken, async (req, res) => {
      try {
        const query = {}
        if (req.query.recruiterId) {
          // Safeguard: Ensure recruiters can only access their own company context bounds
          if (
            req.user._id.toString() !== req.query.recruiterId &&
            req.user.role !== 'admin'
          ) {
            return res.status(403).send({ message: 'Forbidden access.' })
          }
          query.recruiterId = req.query.recruiterId
        }

        const result = await companyCollections.findOne(query)
        res.send(result || {})
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    app.post(
      '/api/companies',
      verifyToken,
      verifRecruiter,
      async (req, res) => {
        try {
          const company = req.body
          const newcompany = {
            ...company,
            status: company.status || 'Pending',
            createdAt: new Date()
          }
          const result = await companyCollections.insertOne(newcompany)
          res.status(201).send(result)
        } catch (err) {
          res.status(400).send({ error: true, message: err.message })
        }
      }
    )

    app.patch(
      '/api/companies/:id',
      verifyToken,
      verifyAdmin,
      async (req, res) => {
        try {
          const id = req.params.id
          const updatedCompany = req.body
          const filter = { _id: new ObjectId(id) }
          const updatedDocument = {
            $set: {
              status: updatedCompany.status,
              updatedAt: new Date()
            }
          }
          const result = await companyCollections.updateOne(
            filter,
            updatedDocument
          )
          res.send(result)
        } catch (err) {
          res.status(400).send({
            error: true,
            message: 'Invalid ID formatting context passed.'
          })
        }
      }
    )

    // --- PLANS API VERTICAL ---
    app.get('/api/plans', async (req, res) => {
      try {
        const query = {}
        if (req.query.planId) {
          query.planId = req.query.planId
        }

        const plan = await plansCollections.findOne(query)
        res.send(plan || {})
      } catch (err) {
        res.status(500).send({ error: true, message: err.message })
      }
    })

    // --- SUBSCRIPTIONS API VERTICAL ---
    app.post('/api/subscriptions', verifyToken, async (req, res) => {
      try {
        const data = req.body
        const subsInfo = {
          ...data,
          createdAt: new Date()
        }

        const subscriptionResult = await subscriptionsCollection.insertOne(
          subsInfo
        )

        const filter = { email: data.email }
        const updateDocument = {
          $set: {
            plan: data.planId
          }
        }

        await userCollections.updateOne(filter, updateDocument)
        res.status(201).send(subscriptionResult)
      } catch (err) {
        res.status(400).send({ error: true, message: err.message })
      }
    })

    // Ping Deployment Notification Validation check block
    await client.db('admin').command({ ping: 1 })
    console.log(
      'Pinged deployment. Successfully tied communication lines to MongoDB cluster.'
    )
  } catch (globalError) {
    console.error('Critical entry point connection crash:', globalError)
  }
}

run().catch(console.dir)

app.listen(port, () => {
  console.log(`HireLoop express network hub listening on port ${port}`)
})
