/**
 * NIT Kurukshetra Campus Data Store & Mock Data
 * Computer Engineering Department Specialization:
 * Functional Branches: CS, IT, AIML, AIDS
 * Authentic NIT KKR Timetables, Faculty Directory & Classroom Differentiation
 */

const INITIAL_DATA = {
  // Functional CS Department Branches
  branches: [
    { code: "CS", name: "Computer Science & Engineering", sections: ["Section-A", "Section-B"], hod: "Dr. Rajesh Kumar" },
    { code: "IT", name: "Information Technology", sections: ["Section-A"], hod: "Dr. Kuldeep Kumar" },
    { code: "AIML", name: "Artificial Intelligence & Machine Learning", sections: ["Section-A"], hod: "Dr. Bharati Sinha" },
    { code: "AIDS", name: "Artificial Intelligence & Data Science", sections: ["Section-A"], hod: "Dr. Vikram Singh" }
  ],

  // ==========================================
  // 1. STUDENT PROFILES (CS, IT, AIML, AIDS)
  // ==========================================
  users: [
    {
      id: "std-001",
      role: "student",
      name: "Aarav Sharma",
      rollNo: "12112045",
      branch: "CS",
      branchName: "Computer Science & Engineering",
      section: "Section-A",
      year: "2nd Year (3rd Semester)",
      hostel: "Hostel No. 7 (Boys)",
      roomNo: "Room 214, B-Block",
      dob: "14-Aug-2005",
      phone: "+91 98765 43210",
      email: "aarav_12112045@nitkkr.ac.in",
      password: "Student@123",
      gender: "Male",
      hideGender: true,
      avatar: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80",
      cgpa: "8.94",
      attendance: "88.5%",
      messDues: "NIL",
      activeCourses: ["CSPC-201", "CSPC-203", "CSPC-205", "CSPC-207", "CSPC-209", "MAIC-201"]
    },
    {
      id: "std-002",
      role: "student",
      name: "Ananya Verma",
      rollNo: "12213012",
      branch: "IT",
      branchName: "Information Technology",
      section: "Section-A",
      year: "2nd Year (3rd Semester)",
      hostel: "Kalpana Chawla Bhawan (Girls)",
      roomNo: "Room 108, Wing-A",
      dob: "22-Mar-2005",
      phone: "+91 98111 22334",
      email: "ananya_12213012@nitkkr.ac.in",
      password: "Student@123",
      gender: "Female",
      hideGender: true,
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
      cgpa: "9.18",
      attendance: "94.2%",
      messDues: "NIL",
      activeCourses: ["ITPC-201", "ITPC-203", "ITPC-205", "ITPC-207", "ITPC-209", "MAIC-201"]
    },
    {
      id: "std-003",
      role: "student",
      name: "Deepak Jain",
      rollNo: "12316024",
      branch: "AIML",
      branchName: "AI & Machine Learning",
      section: "Section-A",
      year: "2nd Year (3rd Semester)",
      hostel: "Hostel No. 10 (Boys)",
      roomNo: "Room 318, C-Block",
      dob: "05-Jan-2005",
      phone: "+91 98761 11223",
      email: "125102039@nitkkr.ac.in",
      password: "Student@123",
      gender: "Male",
      hideGender: true,
      avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80",
      cgpa: "8.75",
      attendance: "89.0%",
      messDues: "NIL",
      activeCourses: ["AIPC-201", "AIPC-203", "AIPC-205", "MAIC-207", "MAIC-205"]
    },
    {
      id: "std-004",
      role: "student",
      name: "Sneha Patel",
      rollNo: "12317015",
      branch: "AIDS",
      branchName: "AI & Data Science",
      section: "Section-A",
      year: "2nd Year (3rd Semester)",
      hostel: "Bhagirathi Bhawan (Girls)",
      roomNo: "Room 205, West Wing",
      dob: "11-Nov-2005",
      phone: "+91 97112 55667",
      email: "sneha_12317015@nitkkr.ac.in",
      password: "Student@123",
      gender: "Female",
      hideGender: true,
      avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80",
      cgpa: "9.05",
      attendance: "92.0%",
      messDues: "NIL",
      activeCourses: ["DSPC-201", "DSPC-203", "DSPC-205", "DSPC-207", "MAIC-209", "MAIC-205"]
    },
    {
      id: "std-005",
      role: "student",
      name: "Tanmay Joshi",
      rollNo: "12112088",
      branch: "CS",
      branchName: "Computer Science & Engineering",
      section: "Section-B",
      year: "2nd Year (3rd Semester)",
      hostel: "Hostel No. 3 (Boys)",
      roomNo: "Room 112, A-Block",
      dob: "19-Sep-2005",
      phone: "+91 98123 44556",
      email: "tanmay_12112088@nitkkr.ac.in",
      password: "Student@123",
      gender: "Male",
      hideGender: true,
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
      cgpa: "8.65",
      attendance: "87.4%",
      messDues: "NIL",
      activeCourses: ["CSPC-201", "CSPC-205", "CSPC-207", "CSPC-209", "MAIC-201"]
    },

    // ==========================================
    // 2. FACULTY PROFILES (CS DEPT)
    // ==========================================
    {
      id: "fac-001",
      role: "faculty",
      name: "Dr. Rajesh Kumar",
      department: "Dept. of Computer Engineering",
      designation: "Professor & Head of Department (HOD)",
      cabin: "CE-204, Computer Block",
      phone: "+91 94161 88920",
      email: "rkumar@nitkkr.ac.in",
      password: "Faculty@123",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
      coursesTaught: ["CSPC-205", "CSPC-201"],
      officeHours: "2:00 PM - 4:00 PM (Mon to Thu)"
    },
    {
      id: "fac-002",
      role: "faculty",
      name: "Dr. Banhi Sanyal",
      department: "Dept. of Computer Engineering",
      designation: "Assistant Professor",
      cabin: "CE-106, Computer Block",
      phone: "+91 94162 44332",
      email: "bsanyal@nitkkr.ac.in",
      password: "Faculty@123",
      gender: "Female",
      avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80",
      coursesTaught: ["CSPC-205"],
      officeHours: "11:00 AM - 1:00 PM (Tue, Thu)"
    },
    {
      id: "fac-003",
      role: "faculty",
      name: "Dr. Vijay Verma",
      department: "Dept. of Computer Engineering",
      designation: "Assistant Professor",
      cabin: "CE-109, Computer Block",
      phone: "+91 98960 55667",
      email: "vverma@nitkkr.ac.in",
      password: "Faculty@123",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80",
      coursesTaught: ["CSPC-201"],
      officeHours: "3:00 PM - 5:00 PM (Mon, Wed)"
    },
    {
      id: "fac-004",
      role: "faculty",
      name: "Dr. Vikram Singh",
      department: "Dept. of Computer Engineering",
      designation: "Assistant Professor & AIDS Coordinator",
      cabin: "CE-208, Computer Block",
      phone: "+91 94164 11229",
      email: "vikram@nitkkr.ac.in",
      password: "Faculty@123",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80",
      coursesTaught: ["AIPC-205", "DSPC-201"],
      officeHours: "10:00 AM - 12:00 PM (Mon, Fri)"
    },
    {
      id: "fac-005",
      role: "faculty",
      name: "Dr. Bharati Sinha",
      department: "Dept. of Computer Engineering",
      designation: "Assistant Professor & AIML Coordinator",
      cabin: "CE-104, Computer Block",
      phone: "+91 94165 77881",
      email: "bsinha@nitkkr.ac.in",
      password: "Faculty@123",
      gender: "Female",
      avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80",
      coursesTaught: ["AIPC-201"],
      officeHours: "2:00 PM - 4:00 PM (Wed, Thu)"
    },

    // ==========================================
    // 3. HOSTEL SUPERVISOR PROFILES
    // ==========================================
    {
      id: "hst-001",
      role: "hostel_supervisor",
      name: "Sh. Vikram Singh",
      hostelName: "Hostel No. 7 & 8 Complex (Boys)",
      designation: "Chief Warden / Hostel Supervisor",
      office: "Ground Floor Admin Block, Hostel-7",
      phone: "+91 98960 77123",
      email: "supervisor.h7@nitkkr.ac.in",
      password: "Hostel@123",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
      supervisedCapacity: "450 Students",
      dailyMealCount: "412 Active Diets"
    },
    {
      id: "hst-002",
      role: "hostel_supervisor",
      name: "Smt. Sunita Sharma",
      hostelName: "Kalpana Chawla Bhawan (KCB Girls)",
      designation: "Senior Warden & Mess In-Charge",
      office: "KCB Admin Block, Room 1",
      phone: "+91 98120 44551",
      email: "warden.kcb@nitkkr.ac.in",
      password: "Hostel@123",
      gender: "Female",
      avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80",
      supervisedCapacity: "550 Students",
      dailyMealCount: "520 Active Diets"
    },
    {
      id: "hst-003",
      role: "hostel_supervisor",
      name: "Sh. Harish Chander",
      hostelName: "Hostel No. 1, 2 & 3 Cluster",
      designation: "Hostel Supervisor",
      office: "Hostel-2 Gate House",
      phone: "+91 94160 33221",
      email: "supervisor.h123@nitkkr.ac.in",
      password: "Hostel@123",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80",
      supervisedCapacity: "600 Students",
      dailyMealCount: "570 Active Diets"
    },
    {
      id: "hst-004",
      role: "hostel_supervisor",
      name: "Sh. Rameshwar Dayal",
      hostelName: "Mega Hostel No. 10 & 11",
      designation: "Chief Warden",
      office: "Hostel-10 Central Tower",
      phone: "+91 94661 88772",
      email: "warden.h10@nitkkr.ac.in",
      password: "Hostel@123",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
      supervisedCapacity: "700 Students",
      dailyMealCount: "680 Active Diets"
    },
    {
      id: "hst-005",
      role: "hostel_supervisor",
      name: "Smt. Rekha Rani",
      hostelName: "Bhagirathi Bhawan (Girls)",
      designation: "Hostel Warden",
      office: "Bhagirathi Bhawan Main Reception",
      phone: "+91 98965 22119",
      email: "warden.bhagirathi@nitkkr.ac.in",
      password: "Hostel@123",
      gender: "Female",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
      supervisedCapacity: "380 Students",
      dailyMealCount: "355 Active Diets"
    },

    // ==========================================
    // 4. ADMINISTRATION PROFILES
    // ==========================================
    {
      id: "adm-main",
      role: "college_admin",
      name: "Shaurya Chauhan (College Admin)",
      department: "Central College Administration",
      designation: "Portal Administrator",
      office: "Administrative Block, NIT Kurukshetra",
      phone: "+91 1744 233208",
      email: "chauhanshaurya1411@gmail.com",
      password: "125102036",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80",
      campusSession: "Academic Year 2026-2027"
    },
    {
      id: "adm-001",
      role: "college_admin",
      name: "Dr. S. K. Mahapatra",
      department: "Office of Dean (Academic Affairs)",
      designation: "Dean Academic & Central Admin Head",
      office: "Golden Jubilee Administrative Block, 2nd Floor",
      phone: "+91 1744 233208",
      email: "dean.academic@nitkkr.ac.in",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80",
      campusSession: "Academic Year 2026-2027"
    },
    {
      id: "adm-002",
      role: "college_admin",
      name: "Dr. Dixit Garg",
      department: "Office of Dean (Student Welfare - DSW)",
      designation: "Dean Student Welfare",
      office: "Student Activity Center (SAC), 1st Floor",
      phone: "+91 1744 233301",
      email: "dsw@nitkkr.ac.in",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80",
      campusSession: "Session 2026-27"
    },
    {
      id: "adm-003",
      role: "college_admin",
      name: "Dr. P. J. Philip",
      department: "Registrar Secretariat & General Administration",
      designation: "Registrar & Chief Administrative Officer",
      office: "Administrative Block, Board Room Wing",
      phone: "+91 1744 238083",
      email: "registrar@nitkkr.ac.in",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
      campusSession: "Session 2026-27"
    },
    {
      id: "adm-004",
      role: "college_admin",
      name: "Dr. Vikas Mittal",
      department: "Training & Placement Cell (T&P)",
      designation: "Prof. In-Charge Training & Placements",
      office: "Senate Hall Annex, T&P Building",
      phone: "+91 1744 233333",
      email: "tpo@nitkkr.ac.in",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
      campusSession: "Graduating Batches 2026-2027"
    },
    {
      id: "adm-005",
      role: "college_admin",
      name: "Sh. K. K. Sharma",
      department: "Estate & Campus Infrastructure Section",
      designation: "Superintending Engineer & Estate Officer",
      office: "Estate Section Building",
      phone: "+91 1744 233450",
      email: "estate@nitkkr.ac.in",
      gender: "Male",
      avatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=150&auto=format&fit=crop&q=80",
      campusSession: "Session 2026-27"
    }
  ],

  // ==========================================
  // OFFICIAL NIT KKR COMPUTER ENGG FACULTY DIRECTORY
  // (From NIT Kurukshetra official website: nitkkr.ac.in)
  // ==========================================
  officialFacultyList: [
    { name: "Dr. Mayank Dave", designation: "Professor", qualification: "Ph.D. (IIT Roorkee)", email: "mdave@nitkkr.ac.in", specialization: "Operating Systems, Computer Networks, MANETs, Mobile Computing", cabin: "CE-201" },
    { name: "Dr. J. K. Chhabra", designation: "Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "j_chhabra@nitkkr.ac.in", specialization: "Software Engineering, Metrics, Big Data, Soft Computing", cabin: "CE-203" },
    { name: "Dr. R. K. Aggarwal", designation: "Professor", qualification: "Ph.D. (IIT Roorkee)", email: "rka1517@nitkkr.ac.in", specialization: "Speech Recognition, Machine Learning, Information Retrieval", cabin: "CE-205" },
    { name: "Dr. Rajesh Kumar", designation: "Professor & HOD", qualification: "Ph.D. (NIT Kurukshetra)", email: "rkumar@nitkkr.ac.in", specialization: "Object-Oriented Design, Distributed Systems, Cloud Architecture", cabin: "CE-204" },
    { name: "Dr. Virender Ranga", designation: "Associate Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "vranga@nitkkr.ac.in", specialization: "DBMS, Wireless Sensor Networks, IoT, Cloud Computing", cabin: "CE-108" },
    { name: "Dr. Priyanka Ahalawat", designation: "Associate Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "priyanka@nitkkr.ac.in", specialization: "Computer Architecture, Information Security, Cryptography", cabin: "CE-107" },
    { name: "Dr. Kuldeep Kumar", designation: "Assistant Professor", qualification: "Ph.D. (JNU New Delhi)", email: "kuldeep@nitkkr.ac.in", specialization: "Software Engineering, Malware Analysis, Machine Learning", cabin: "CE-105" },
    { name: "Dr. Santosh Kumar", designation: "Assistant Professor", qualification: "Ph.D. (IIT BHU)", email: "santosh@nitkkr.ac.in", specialization: "Design and Analysis of Algorithms, Data Structures, Graph Theory", cabin: "CE-111" },
    { name: "Dr. Vikram Singh", designation: "Assistant Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "vikram@nitkkr.ac.in", specialization: "Data Science, Databases, Big Data Analytics, Machine Learning", cabin: "CE-208" },
    { name: "Dr. Bharati Sinha", designation: "Assistant Professor", qualification: "Ph.D. (IIT Delhi)", email: "bsinha@nitkkr.ac.in", specialization: "Artificial Intelligence, Knowledge Representation, Problem Solving", cabin: "CE-104" },
    { name: "Dr. Banhi Sanyal", designation: "Assistant Professor", qualification: "Ph.D. (IIT Roorkee)", email: "bsanyal@nitkkr.ac.in", specialization: "Java OOP, Deep Learning, Image Processing, Edge AI", cabin: "CE-106" },
    { name: "Dr. Vijay Verma", designation: "Assistant Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "vverma@nitkkr.ac.in", specialization: "Design and Analysis of Algorithms, Complexity Theory, Automata", cabin: "CE-109" },
    { name: "Dr. Shweta Sharma", designation: "Assistant Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "shweta@nitkkr.ac.in", specialization: "IoT Programming, Wireless Sensor Networks, Cyber Physical Systems", cabin: "CE-112" },
    { name: "Dr. Vaibhav Agarwal", designation: "Assistant Professor", qualification: "Ph.D. (IIT Roorkee)", email: "vaibhav@nitkkr.ac.in", specialization: "Computer Organization & Architecture, High Performance Computing", cabin: "CE-110" },
    { name: "Dr. Kriti Bhushan", designation: "Assistant Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "kritibhushan@nitkkr.ac.in", specialization: "Software Engineering, DDoS Defense, Network Security", cabin: "CE-114" },
    { name: "Dr. Amandeep Kaur", designation: "Assistant Professor", qualification: "Ph.D. (NIT Jalandhar)", email: "amandeep@nitkkr.ac.in", specialization: "IoT Systems, Cloud Computing, Embedded Programming", cabin: "CE-115" },
    { name: "Dr. Ch. Rajesh", designation: "Assistant Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "chrajesh@nitkkr.ac.in", specialization: "Algorithms, Foundation of Data Science, Data Structures", cabin: "CE-116" },
    { name: "Dr. Minakshi Sharma", designation: "Assistant Professor", qualification: "Ph.D. (NIT Kurukshetra)", email: "minakshi@nitkkr.ac.in", specialization: "Algorithms, Data Structures, Cloud Security", cabin: "CE-118" }
  ],

  // ==========================================
  // REAL TIME TABLE PROVIDED BY USER
  // DEPARTMENT: Computer Engineering | ODD SEM 2026-27 | SEMESTER: III
  // Courses: CS (Sec A & B), IT (Sec A), AIML (Sec A), AIDS (Sec A)
  // ==========================================
  departmentTimetables: {
    "CS": {
      courseName: "B.Tech (Computer Science & Engineering)",
      semester: "Semester III",
      sections: {
        "Section-A": {
          "Monday": [
            { period: "1", time: "08:30 - 09:25", subject: "CSPC 201: Design and Analysis of Algorithms", faculty: "Dr. Vijay Verma", venue: "LHC 102" },
            { period: "2", time: "09:30 - 10:25", subject: "MAIC 201: Mathematics III", faculty: "Dr. Pragati Sharma", venue: "LHC 102" },
            { period: "3", time: "10:30 - 11:25", subject: "CSPC 209: IoT Programming (Lab)", faculty: "Dr. Amandeep Kaur", venue: "LAB 3", isLab: true },
            { period: "6", time: "02:00 - 02:55", subject: "CSPC 207: Software Engineering", faculty: "Dr. Vijay Kumar Sharma", venue: "LHC 305" },
            { period: "7", time: "03:00 - 03:55", subject: "CSPC 203: Computer Organization and Architecture", faculty: "Dr. Vaibhav Agarwal", venue: "LHC 305" }
          ],
          "Tuesday": [
            { period: "1", time: "08:30 - 09:25", subject: "MAIC 201: Mathematics III", faculty: "Dr. Pragati Sharma", venue: "LHC 106" },
            { period: "2", time: "09:30 - 10:25", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 106" },
            { period: "3", time: "10:30 - 11:25", subject: "CSPC 203: Computer Organization and Architecture", faculty: "Dr. Vaibhav Agarwal", venue: "LHC 305" },
            { period: "4", time: "11:30 - 12:25", subject: "CSPC 207: Software Engineering", faculty: "Dr. Vijay Kumar Sharma", venue: "LHC 305" }
          ],
          "Wednesday": [
            { period: "1-2", time: "08:30 - 10:25", subject: "CSPC 201(P): DAA Lab / CSPC 205(P): Java Lab", faculty: "Dr. Vijay Verma / Ms. Neha", venue: "M 305 / Lab 3", isLab: true },
            { period: "3", time: "10:30 - 11:25", subject: "CSPC 209: IoT Programming Lab", faculty: "Dr. Shweta Sharma", venue: "LAB 4", isLab: true },
            { period: "6", time: "02:00 - 02:55", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 105" },
            { period: "7", time: "03:00 - 03:55", subject: "CSPC 209: IoT Programming (Theory)", faculty: "Dr. Shweta Sharma", venue: "LHC 105" }
          ],
          "Thursday": [
            { period: "1", time: "08:30 - 09:25", subject: "CSPC 203: Computer Organization and Architecture", faculty: "Dr. Vaibhav Agarwal", venue: "LHC 305" },
            { period: "2", time: "09:30 - 10:25", subject: "CSPC 207: Software Engineering", faculty: "Dr. Vijay Kumar Sharma", venue: "LHC 305" },
            { period: "3", time: "10:30 - 11:25", subject: "MAIC 201: Mathematics III", faculty: "Dr. Pragati Sharma", venue: "LHC 105" },
            { period: "4", time: "11:30 - 12:25", subject: "CSPC 201: Design and Analysis of Algorithms", faculty: "Dr. Vijay Verma", venue: "LHC 105" },
            { period: "7", time: "03:00 - 03:55", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 105" }
          ],
          "Friday": [
            { period: "1", time: "08:30 - 09:25", subject: "CSPC 201: Design and Analysis of Algorithms", faculty: "Dr. Vijay Verma", venue: "LHC 102" },
            { period: "2", time: "09:30 - 10:25", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 102" },
            { period: "3-4", time: "10:30 - 12:25", subject: "CSPC 207: Software Engineering Lab", faculty: "Dr. Kriti Bhushan", venue: "LAB 8", isLab: true }
          ]
        },
        "Section-B": {
          "Monday": [
            { period: "1", time: "08:30 - 09:25", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 202" },
            { period: "2", time: "09:30 - 10:25", subject: "CSPC 201: Design and Analysis of Algorithms", faculty: "Dr. Vijay Verma", venue: "LHC 202" },
            { period: "3", time: "10:30 - 11:25", subject: "CSPC 207: Software Engineering (Lab)", faculty: "Dr. Kriti Bhushan", venue: "LAB 4", isLab: true },
            { period: "4", time: "11:30 - 12:25", subject: "CSPC 205: Java OOP Lab", faculty: "Dr. Banhi Sanyal", venue: "LAB 10", isLab: true }
          ],
          "Tuesday": [
            { period: "1-2", time: "08:30 - 10:25", subject: "CSPC 201(P): DAA Lab / CSPC 209: IoT Lab", faculty: "Dr. Vijay Verma / Mr. Rohitashwa", venue: "M 305 / Lab 1", isLab: true },
            { period: "6", time: "02:00 - 02:55", subject: "MAIC 201: Mathematics III", faculty: "Dr. Saraswati Yadav", venue: "LHC 102" }
          ],
          "Wednesday": [
            { period: "1-2", time: "08:30 - 10:25", subject: "CSPC 209: IoT Lab / CSPC 201(P): DAA Lab", faculty: "Ms. Nitika / Dr. Minakshi Sharma", venue: "Lab 1 / M 306", isLab: true },
            { period: "3-4", time: "10:30 - 12:25", subject: "CSPC 205: Java Lab / CSPC 207: SE Lab", faculty: "Dr. Banhi Sanyal / Dr. Kuldeep Kumar", venue: "LAB 10 / S 310", isLab: true },
            { period: "6", time: "02:00 - 02:55", subject: "MAIC 201: Mathematics III", faculty: "Dr. Saraswati Yadav", venue: "LHC 202" },
            { period: "7", time: "03:00 - 03:55", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 202" }
          ],
          "Thursday": [
            { period: "3", time: "10:30 - 11:25", subject: "CSPC 201: Design and Analysis of Algorithms", faculty: "Dr. Vijay Verma", venue: "LHC 202" },
            { period: "4", time: "11:30 - 12:25", subject: "CSPC 205: Object-Oriented Programming using Java", faculty: "Dr. Banhi Sanyal", venue: "LHC 202" },
            { period: "7", time: "03:00 - 03:55", subject: "MAIC 201: Mathematics III", faculty: "Dr. Saraswati Yadav", venue: "LHC 202" }
          ],
          "Friday": [
            { period: "1", time: "08:30 - 09:25", subject: "CSPC 209: IoT Programming", faculty: "Dr. Shweta Sharma", venue: "LHC 106" },
            { period: "2", time: "09:30 - 10:25", subject: "CSPC 201: Design and Analysis of Algorithms", faculty: "Dr. Vijay Verma", venue: "LHC 106" }
          ]
        }
      }
    },

    "IT": {
      courseName: "B.Tech (Information Technology)",
      semester: "Semester III",
      sections: {
        "Section-A": {
          "Monday": [
            { period: "1", time: "08:30 - 09:25", subject: "ITPC 201: Design and Analysis of Algorithms", faculty: "Dr. Santosh Kumar", venue: "LHC 106" },
            { period: "2", time: "09:30 - 10:25", subject: "ITPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "LHC 106" },
            { period: "3", time: "10:30 - 11:25", subject: "ITPC 203: Computer Organization and Architecture", faculty: "Dr. Priyanka Ahalawat", venue: "LHC 106" },
            { period: "4", time: "11:30 - 12:25", subject: "ITPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "M 305" },
            { period: "8", time: "04:00 - 04:55", subject: "MAIC 201: Mathematics III", faculty: "Dr. Pragati Sharma", venue: "LHC 105" }
          ],
          "Tuesday": [
            { period: "1-2", time: "08:30 - 10:25", subject: "ITPC 209(P): IoT Lab / ITPC 201: DAA Lab", faculty: "Dr. Amandeep Kaur / Dr. Santosh Kumar", venue: "LAB 10 / LAB 6", isLab: true },
            { period: "3-4", time: "10:30 - 12:25", subject: "ITPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "M 305" }
          ],
          "Wednesday": [
            { period: "2", time: "09:30 - 10:25", subject: "MAIC 201: Mathematics III", faculty: "Dr. Pragati Sharma", venue: "LHC 104" },
            { period: "3", time: "10:30 - 11:25", subject: "ITPC 205: Object-Oriented Programming using Java", faculty: "Dr. Vivek Sethi", venue: "LHC 305" },
            { period: "5", time: "01:00 - 01:55", subject: "ITPC 201: Design and Analysis of Algorithms", faculty: "Dr. Santosh Kumar", venue: "LHC 106" },
            { period: "6", time: "02:00 - 02:55", subject: "ITPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "LHC 106" },
            { period: "7", time: "03:00 - 03:55", subject: "ITPC 203: Computer Organization and Architecture", faculty: "Dr. Priyanka Ahalawat", venue: "LHC 106" }
          ],
          "Thursday": [
            { period: "1-2", time: "08:30 - 10:25", subject: "ITPC 205: Java Lab / ITPC 209: IoT Lab", faculty: "Dr. Vivek Sethi / Dr. Punit Kumar", venue: "LAB 4 / LAB 3", isLab: true },
            { period: "3", time: "10:30 - 11:25", subject: "ITPC 205: Object-Oriented Programming using Java", faculty: "Dr. Vivek Sethi", venue: "LHC 305" },
            { period: "6", time: "02:00 - 02:55", subject: "ITPC 209: IoT Programming", faculty: "Dr. Shweta Sharma", venue: "MCA 304" },
            { period: "7", time: "03:00 - 03:55", subject: "MAIC 201: Mathematics III", faculty: "Dr. Pragati Sharma", venue: "MCA 304" }
          ],
          "Friday": [
            { period: "4", time: "11:30 - 12:25", subject: "ITPC 205: Object-Oriented Programming using Java", faculty: "Dr. Vivek Sethi", venue: "LHC 305" },
            { period: "6", time: "02:00 - 02:55", subject: "ITPC 201: Design and Analysis of Algorithms", faculty: "Dr. Santosh Kumar", venue: "LHC 105" },
            { period: "7", time: "03:00 - 03:55", subject: "ITPC 203: Computer Organization and Architecture", faculty: "Dr. Priyanka Ahalawat", venue: "LHC 105" },
            { period: "8", time: "04:00 - 04:55", subject: "ITPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "LHC 105" }
          ]
        }
      }
    },

    "AIML": {
      courseName: "B.Tech (AI & Machine Learning)",
      semester: "Semester III",
      sections: {
        "Section-A": {
          "Monday": [
            { period: "3", time: "10:30 - 11:25", subject: "AIPC 203: Design and Analysis of Algorithms", faculty: "Dr. Santosh Kumar", venue: "LHC 105" },
            { period: "4", time: "11:30 - 12:25", subject: "MAIC 207: Mathematics for AI", faculty: "Dr. Gourav Kumar", venue: "LHC 105" },
            { period: "7-8", time: "03:00 - 04:55", subject: "AIPC 205: DBMS / AIPC 203: DAA Lab", faculty: "Dr. Vikram Singh / Dr. Santosh Kumar", venue: "M 305 / LAB 6", isLab: true }
          ],
          "Tuesday": [
            { period: "1-2", time: "08:30 - 10:25", subject: "AIPC 205: DBMS Lab / AIPC 201: KRPS Theory", faculty: "Ms. Sakshi / Dr. Bharati Sinha", venue: "Lab 3 / LHC 105", isLab: true },
            { period: "3", time: "10:30 - 11:25", subject: "AIPC 205: Database Management Systems", faculty: "Dr. Vikram Singh", venue: "LHC 105" },
            { period: "7", time: "03:00 - 03:55", subject: "MAIC 207: Mathematics for AI", faculty: "Dr. Gourav Kumar", venue: "LHC 105" },
            { period: "8", time: "04:00 - 04:55", subject: "MAIC 205: Probability & Statistics", faculty: "Dr. Pragati Sharma", venue: "LHC 105" }
          ],
          "Wednesday": [
            { period: "1", time: "08:30 - 09:25", subject: "AIPC 203: Design and Analysis of Algorithms", faculty: "Dr. Santosh Kumar", venue: "LHC 105" },
            { period: "2", time: "09:30 - 10:25", subject: "AIPC 205: Database Management Systems", faculty: "Dr. Vikram Singh", venue: "LHC 105" },
            { period: "3-4", time: "10:30 - 12:25", subject: "AIPC 201: Knowledge Representation & Search (Lab)", faculty: "Dr. Bharati Sinha", venue: "LHC 105 / LAB 6", isLab: true },
            { period: "8", time: "04:00 - 04:55", subject: "MAIC 205: Probability & Statistics", faculty: "Dr. Pragati Sharma", venue: "LHC 102" }
          ],
          "Thursday": [
            { period: "3", time: "10:30 - 11:25", subject: "AIPC 205: Database Management Systems", faculty: "Dr. Vikram Singh", venue: "LHC 106" },
            { period: "4", time: "11:30 - 12:25", subject: "MAIC 207: Mathematics for AI", faculty: "Dr. Gourav Kumar", venue: "LHC 106" },
            { period: "6", time: "02:00 - 02:55", subject: "MAIC 205: Probability & Statistics", faculty: "Dr. Pragati Sharma", venue: "LHC 102" },
            { period: "7-8", time: "03:00 - 04:55", subject: "AIPC 203: DAA Lab / AIPC 201(P): KRPS Lab", faculty: "Dr. Santosh Kumar / Mr. Sumit", venue: "LAB 6 / Lab 4", isLab: true }
          ],
          "Friday": [
            { period: "2", time: "09:30 - 10:25", subject: "AIPC 203: Design and Analysis of Algorithms", faculty: "Dr. Santosh Kumar", venue: "LHC 105" },
            { period: "3", time: "10:30 - 11:25", subject: "AIPC 201: Knowledge Representation and Problem Searching", faculty: "Dr. Bharati Sinha", venue: "LHC 105" }
          ]
        }
      }
    },

    "AIDS": {
      courseName: "B.Tech (AI & Data Science)",
      semester: "Semester III",
      sections: {
        "Section-A": {
          "Monday": [
            { period: "1", time: "08:30 - 09:25", subject: "MAIC 209: Optimization & Linear Algebra", faculty: "Dr. Amit Prakash", venue: "LHC 105" },
            { period: "2", time: "09:30 - 10:25", subject: "DSPC 201: Foundations of Data Science", faculty: "Dr. Vikram Singh", venue: "LHC 105" },
            { period: "3", time: "10:30 - 11:25", subject: "DSPC 203: Design and Analysis of Algorithms", faculty: "Dr. Ch. Rajesh", venue: "LHC 305" },
            { period: "4", time: "11:30 - 12:25", subject: "DSPC 205: Computer Organization and Architecture", faculty: "Dr. Priyanka Ahalawat", venue: "LHC 305" }
          ],
          "Tuesday": [
            { period: "1", time: "08:30 - 09:25", subject: "DSPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "LHC 105" },
            { period: "2", time: "09:30 - 10:25", subject: "MAIC 205: Probability and Statistics", faculty: "Dr. Munnu Sonker", venue: "LHC 105" },
            { period: "3", time: "10:30 - 11:25", subject: "DSPC 203: DAA Lab", faculty: "Dr. Minakshi Sharma", venue: "S 310", isLab: true },
            { period: "5", time: "01:00 - 01:55", subject: "DSPC 201: Foundations of Data Science", faculty: "Dr. Vikram Singh", venue: "LHC 105" }
          ],
          "Wednesday": [
            { period: "1", time: "08:30 - 09:25", subject: "MAIC 205: Probability and Statistics", faculty: "Dr. Munnu Sonker", venue: "LHC 202" },
            { period: "2", time: "09:30 - 10:25", subject: "MAIC 209: Optimization & Linear Algebra", faculty: "Dr. Amit Prakash", venue: "LHC 202" },
            { period: "6", time: "02:00 - 02:55", subject: "DSPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "LHC 105" },
            { period: "7-8", time: "03:00 - 04:55", subject: "DSPC 203: DAA / DSPC 201: FDS Lab", faculty: "Dr. Minakshi Sharma / Dr. Vikram Singh", venue: "M 305 / M 306", isLab: true }
          ],
          "Thursday": [
            { period: "1", time: "08:30 - 09:25", subject: "DSPC 201: Foundations of Data Science", faculty: "Dr. Vikram Singh", venue: "LHC 105" },
            { period: "2", time: "09:30 - 10:25", subject: "MAIC 209: Optimization & Linear Algebra", faculty: "Dr. Amit Prakash", venue: "LHC 105" },
            { period: "6", time: "02:00 - 02:55", subject: "DSPC 205: Computer Organization and Architecture", faculty: "Dr. Priyanka Ahalawat", venue: "LHC 305" },
            { period: "7", time: "03:00 - 03:55", subject: "DSPC 203: Design and Analysis of Algorithms", faculty: "Dr. Ch. Rajesh", venue: "LHC 305" }
          ],
          "Friday": [
            { period: "1", time: "08:30 - 09:25", subject: "DSPC 201: Foundations of Data Science", faculty: "Dr. Vikram Singh", venue: "M 306" },
            { period: "2", time: "09:30 - 10:25", subject: "MAIC 205: Probability and Statistics", faculty: "Dr. Munnu Sonker", venue: "MCA 304" },
            { period: "3", time: "10:30 - 11:25", subject: "DSPC 207: Software Engineering", faculty: "Dr. Kuldeep Kumar", venue: "MCA 304" },
            { period: "6", time: "02:00 - 02:55", subject: "DSPC 203: Design and Analysis of Algorithms", faculty: "Dr. Ch. Rajesh", venue: "LHC 305" },
            { period: "7", time: "03:00 - 03:55", subject: "DSPC 205: Computer Organization and Architecture", faculty: "Dr. Priyanka Ahalawat", venue: "LHC 305" }
          ]
        }
      }
    }
  },

  // ==========================================
  // COURSES WITH PROPER DIFFERENTIATION
  // Across CS, IT, AIML, AIDS
  // ==========================================
  courses: [],

  // ==========================================
  // REAL MARKETPLACE STORE (NO AI AUTO-REPLIES)
  // Chat messages stored per listing & buyer
  // ==========================================
  marketplace: [
    {
      id: "item-01",
      mode: "Sell",
      title: "Hero Sprint 21-Speed Gear Bicycle",
      category: "Bicycle & Mobility",
      price: "₹2,600",
      condition: "Very Good (Smooth brakes, new chain)",
      timings: "Available for immediate pickup after 5 PM",
      sellerName: "Rohan Gupta",
      sellerRoll: "12316024",
      sellerHostel: "Hostel 10, Room 318",
      sellerPhone: "+91 98761 11223",
      image: "https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=500&auto=format&fit=crop&q=80",
      description: "Well maintained Hero Sprint bicycle, dual disc brakes, 21-speed Shimano gears. Perfect for moving between Hostel 10 and LHC / Sports Complex. Lock and front LED light included.",
      aiPriceSuggested: "₹2,400 - ₹2,750 (Based on usage at NIT KKR)",
      date: "2 hours ago",
      status: "Available"
    },
    {
      id: "item-02",
      mode: "Borrow",
      title: "Casio FX-991ES Plus Scientific Calculator",
      category: "Academic Stationery",
      price: "Free Borrow",
      condition: "Excellent working condition",
      timings: "Needed: Tomorrow 9:00 AM to 1:00 PM for CSPC 205 Java Exam",
      sellerName: "Aarav Sharma",
      sellerRoll: "12112045",
      sellerHostel: "Hostel 7, Room 214",
      sellerPhone: "+91 98765 43210",
      image: "https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=500&auto=format&fit=crop&q=80",
      description: "Need fx-991ES or 991MS calculator for tomorrow's exam calculation. Will return immediately at 1:15 PM at LHC porch with chocolates!",
      aiPriceSuggested: "Deposit: ₹200 (Refundable upon return)",
      date: "4 hours ago",
      status: "Open Request"
    },
    {
      id: "item-03",
      mode: "Lend",
      title: "Engineering Graphics Mini-Drafter + Heavy Sheet Holder",
      category: "Engineering Tools",
      price: "Free Lending / Security Deposit ₹100",
      condition: "Certified accurate alignment, Omega brand",
      timings: "Available for 5 days (Return by Dec 03)",
      sellerName: "Tanmay Joshi",
      sellerRoll: "12112088",
      sellerHostel: "Hostel 3, Room 112",
      sellerPhone: "+91 98123 44556",
      image: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=500&auto=format&fit=crop&q=80",
      description: "Finished my drawing labs. Lending my Omega mini-drafter and cylindrical sheet holder to juniors who need it for practicals.",
      aiPriceSuggested: "Rental value: ₹0 (Peer Lending)",
      date: "Yesterday",
      status: "Available to Lend"
    },
    {
      id: "item-04",
      mode: "Lost",
      title: "Lost: Matte Black Titan Watch near Central Gym",
      category: "Accessories / Valuables",
      price: "Reward: ₹500",
      condition: "Black metal chain, scratch on bezel",
      timings: "Lost on Nov 27 around 6:30 PM",
      sellerName: "Rohan Gupta",
      sellerRoll: "12316024",
      sellerHostel: "Hostel 10, Room 318",
      sellerPhone: "+91 98761 11223",
      image: "https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=500&auto=format&fit=crop&q=80",
      description: "Left the watch near the locker rack in Central Sports Complex on Wednesday evening. Please contact if found!",
      date: "1 day ago",
      status: "Searching"
    },
    {
      id: "item-05",
      mode: "Found",
      title: "Found: Boat Airdopes 141 Case near LHC-102",
      category: "Electronics",
      price: "Claim with Verification",
      condition: "Found with charging cable",
      timings: "Found on Nov 28, 10:45 AM after CSPC-201 class",
      sellerName: "Ananya Verma",
      sellerRoll: "12213012",
      sellerHostel: "Kalpana Chawla Bhawan, Room 108",
      sellerPhone: "+91 98111 22334",
      image: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=500&auto=format&fit=crop&q=80",
      description: "Found on desk row 3 in LHC-102 after class. Owner can verify serial number or connect their phone to collect.",
      date: "3 hours ago",
      status: "Awaiting Claim"
    },
    {
      id: "item-06",
      mode: "Buy",
      title: "Looking to Buy: Used Induction Cooktop",
      category: "Hostel Appliances",
      price: "Budget: ₹800 - ₹1,200",
      condition: "Fully functional heating plate",
      timings: "Needed this week before winter break",
      sellerName: "Sneha Patel",
      sellerRoll: "12317015",
      sellerHostel: "Bhagirathi Bhawan, Room 205",
      sellerPhone: "+91 97112 55667",
      image: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=500&auto=format&fit=crop&q=80",
      description: "Need an induction cooktop for late night tea/Maggi in hostel. Paying instantly via UPI.",
      date: "5 hours ago",
      status: "Active Buy Request"
    }
  ],

  // Real Chat Conversations Store: { conversationKey: [ { sender, text, time, status } ] }
  marketplaceChats: {
    "item-01__Aarav Sharma<->Rohan Gupta": [
      { sender: "Aarav Sharma", text: "Hi Rohan! Is the Hero Sprint cycle still available?", time: "11:20 AM", status: "Delivered" },
      { sender: "Rohan Gupta", text: "Yes Aarav, it is available! You can test ride it near Hostel 10 after 5 PM.", time: "11:45 AM", status: "Read" }
    ]
  },

  // Datesheet for End-Sem
  datesheet: [
    {
      code: "CSPC-205",
      subject: "Object-Oriented Programming using Java",
      examType: "End-Semester Theory Exam",
      date: "Nov 29, 2026",
      isoDate: "2026-11-29",
      time: "09:30 AM - 12:30 PM",
      room: "LHC-102 / LHC-106",
      status: "Completed",
      syllabusUnits: "Units 1 to 5",
      isTomorrow: false
    },
    {
      code: "CSPC-201",
      subject: "Design and Analysis of Algorithms",
      examType: "End-Semester Theory Exam",
      date: "Dec 03, 2026",
      isoDate: "2026-12-03",
      time: "09:30 AM - 12:30 PM",
      room: "LHC-102 / LHC-105",
      status: "In 4 Days",
      syllabusUnits: "Units 1 to 4"
    },
    {
      code: "CSPC-203",
      subject: "Computer Organization and Architecture",
      examType: "End-Semester Theory Exam",
      date: "Dec 06, 2026",
      isoDate: "2026-12-06",
      time: "02:00 PM - 05:00 PM",
      room: "LHC-305",
      status: "In 7 Days",
      syllabusUnits: "Units 1 to 4"
    },
    {
      code: "CSPC-207",
      subject: "Software Engineering",
      examType: "End-Semester Theory Exam",
      date: "Dec 10, 2026",
      isoDate: "2026-12-10",
      time: "09:30 AM - 12:30 PM",
      room: "LHC-305",
      status: "In 11 Days",
      syllabusUnits: "Units 1 to 4"
    }
  ],

  // Digital Locker
  documents: [
    { id: "doc-01", title: "NIT Kurukshetra Student ID Card", category: "Identity", fileType: "PDF / Verified Digilocker", issueDate: "Aug 2024", verified: true, size: "1.2 MB" },
    { id: "doc-02", title: "Semester 2 Official Grade Sheet (CGPA: 8.94)", category: "Academic", fileType: "PDF", issueDate: "Jul 2026", verified: true, size: "850 KB" },
    { id: "doc-03", title: "Hostel Allotment Letter (Hostel 7, Room 214)", category: "Hostel", fileType: "PDF", issueDate: "Aug 2026", verified: true, size: "620 KB" },
    { id: "doc-04", title: "Semester 3 Fee Receipt (SBI Collect)", category: "Financial", fileType: "PDF", issueDate: "Aug 2026", verified: true, size: "410 KB" },
    { id: "doc-05", title: "Bonafide Student Certificate", category: "Certificates", fileType: "Signed PDF", issueDate: "Oct 2026", verified: true, size: "720 KB" }
  ],

  // Complaints
  complaints: [
    {
      id: "CMP-HST-1042",
      type: "hostel",
      title: "Water Cooler on 2nd Floor B-Block not cooling",
      category: "Drinking Water / Maintenance",
      hostel: "Hostel No. 7",
      roomNo: "Room 214 / Corridor 2B",
      studentName: "Aarav Sharma",
      studentRoll: "12112045",
      date: "Nov 27, 2026",
      urgency: "High",
      status: "In Progress",
      supervisorNote: "Electrician assigned for compressor gas refilling.",
      timeline: [
        { time: "Nov 27, 02:15 PM", msg: "Complaint registered by student" },
        { time: "Nov 28, 10:00 AM", msg: "Technician dispatched" }
      ]
    },
    {
      id: "CMP-HST-1035",
      type: "hostel",
      title: "Room 108 Ceiling Fan Bearing Noise",
      category: "Electrical Maintenance",
      hostel: "Kalpana Chawla Bhawan",
      roomNo: "Room 108",
      studentName: "Ananya Verma",
      studentRoll: "12213012",
      date: "Nov 20, 2026",
      urgency: "Normal",
      status: "Resolved",
      supervisorNote: "Caretaker replaced ball bearing and capacitor.",
      timeline: [
        { time: "Nov 20, 09:00 AM", msg: "Complaint registered" },
        { time: "Nov 21, 04:00 PM", msg: "Resolved by technician" }
      ]
    },
    {
      id: "CMP-COL-8012",
      type: "college",
      title: "Overhead Projector HDMI Port faulty in LHC-102",
      category: "Academic Infrastructure",
      department: "Lecture Hall Complex (LHC)",
      roomNo: "LHC-102",
      studentName: "Dr. Banhi Sanyal",
      studentRoll: "Faculty CE-106",
      date: "Nov 26, 2026",
      urgency: "High",
      status: "Resolved",
      adminNote: "Estate section replaced HDMI splitter and cable.",
      timeline: [
        { time: "Nov 26, 11:45 AM", msg: "Logged by Faculty" },
        { time: "Nov 27, 05:00 PM", msg: "Tested and resolved" }
      ]
    },
    {
      id: "CMP-COL-8015",
      type: "college",
      title: "Wi-Fi Access Point CCN-LHC2 intermittent signal drop",
      category: "Network / CCN",
      department: "Center of Computing & Networking (CCN)",
      roomNo: "LHC 2nd Floor Corridor",
      studentName: "Aarav Sharma",
      studentRoll: "12112045",
      date: "Nov 28, 2026",
      urgency: "Medium",
      status: "Pending",
      adminNote: "Forwarded to Network Engineer CCN",
      timeline: [
        { time: "Nov 28, 09:15 AM", msg: "Complaint registered" }
      ]
    }
  ],

  // Mess Rebates
  messRebates: [
    {
      id: "REB-2026-881",
      studentName: "Aarav Sharma",
      studentRoll: "12112045",
      hostel: "Hostel No. 7",
      roomNo: "214",
      startDate: "2026-12-18",
      endDate: "2026-12-28",
      totalDays: 11,
      rebateRatePerDay: 140,
      totalRefund: "₹1,540",
      reason: "Winter Inter-Semester break",
      status: "Approved",
      appliedOn: "Nov 25, 2026",
      supervisorComment: "Approved as per NIT KKR Mess Rule (Min 3 continuous days)."
    },
    {
      id: "REB-2026-892",
      studentName: "Aarav Sharma",
      studentRoll: "12112045",
      hostel: "Hostel No. 7",
      roomNo: "214",
      startDate: "2026-11-30",
      endDate: "2026-12-02",
      totalDays: 3,
      rebateRatePerDay: 140,
      totalRefund: "₹420",
      reason: "Attending Smart India Hackathon Regional Round at IIT Delhi",
      status: "Pending",
      appliedOn: "Nov 28, 2026",
      supervisorComment: "Under review with event clearance"
    }
  ],

  // AI Notices
  notices: [
    {
      id: "NOT-2026-001",
      title: "End Semester Examination Schedule & Seating Plan for Autumn 2026",
      category: "Examination",
      date: "Nov 27, 2026",
      publisher: "Dean (Academic Affairs)",
      priority: "High",
      urgencyBadge: "CRITICAL",
      targetedBranch: ["CS", "IT", "AIML", "AIDS"],
      targetedYear: ["2nd Year", "3rd Year", "4th Year"],
      aiSummary: {
        deadlines: "Exams commence from Nov 29, 2026 (09:30 AM). Physical ID card mandatory.",
        keyAction: "Verify room allocation in LHC. Reporting time is 20 minutes prior to bell.",
        targetedAudience: "All Regular B.Tech CS, IT, AIML, AIDS students.",
        aiCategory: "Official Exam Notification"
      },
      content: "All B.Tech Computer Engineering department students are hereby notified that the End Semester Theory Examinations will commence as per schedule from 29.11.2026."
    },
    {
      id: "NOT-2026-002",
      title: "TCS & Google Global Hackathon & Campus Recruitment Registration",
      category: "Placements / T&P",
      date: "Nov 26, 2026",
      publisher: "Training & Placement Cell",
      priority: "High",
      urgencyBadge: "ACTION REQUIRED",
      targetedBranch: ["CS", "IT", "AIML", "AIDS"],
      targetedYear: ["3rd Year", "4th Year"],
      aiSummary: {
        deadlines: "Registration portal closes on Dec 01, 2026 at 05:00 PM.",
        keyAction: "Upload updated resume on Superset portal.",
        targetedAudience: "B.Tech CS/IT/AIML/AIDS with CGPA >= 7.5.",
        aiCategory: "Placement Alert"
      },
      content: "Eligible students with CGPA 7.50 and above with no active backlogs are directed to register on the T&P Superset portal."
    }
  ],

  // Notifications
  notifications: [
    { id: "notif-01", role: "all", title: "End Sem Theory Datesheet Published", desc: "Dean Academic published Autumn 2026 schedule for CS, IT, AIML, AIDS.", time: "10 mins ago", type: "urgent", icon: "fa-file-signature", read: false },
    { id: "notif-02", role: "student", title: "CSPC 205: Java Assignment 4 Due Tomorrow", desc: "Dr. Banhi Sanyal posted deadline: Thread-Safe Banking Application closes at 11:59 PM.", time: "1 hour ago", type: "academic", icon: "fa-graduation-cap", read: false },
    { id: "notif-03", role: "hostel_supervisor", title: "New Mess Rebate Application: Aarav Sharma", desc: "Application for 3 days leave (SIH Regional Round) pending approval.", time: "2 hours ago", type: "hostel", icon: "fa-utensils", read: false },
    { id: "notif-04", role: "college_admin", title: "LHC Wi-Fi Grievance Logged", desc: "Student reported intermittent signal drops at LHC 2nd floor.", time: "3 hours ago", type: "admin", icon: "fa-tools", read: false },
    { id: "notif-05", role: "faculty", title: "New Submissions Ready for Evaluation", desc: "CSPC 205 Java Lab assignment submissions ready on Classroom.", time: "4 hours ago", type: "academic", icon: "fa-check-circle", read: false }
  ],

  // Institute Academic Calendar (2026-2027)
  calendarEvents: [
    { date: "Aug 03, 2026", title: "Commencement of Odd Semester Classes", type: "Academic" },
    { date: "Sep 21 - Sep 26, 2026", title: "Mid-Semester Examinations (Mid-Sem I)", type: "Examination" },
    { date: "Oct 16 - Oct 18, 2026", title: "Confluence — Annual Cultural Fest", type: "Cultural Fest" },
    { date: "Nov 06 - Nov 08, 2026", title: "Techspardha — Annual Technical Symposium", type: "Tech Fest" },
    { date: "Nov 29 - Dec 12, 2026", title: "End-Semester Theory Examinations (Autumn 2026)", type: "Examination" },
    { date: "Dec 15 - Dec 31, 2026", title: "Winter Vacation & Inter-Semester Break", type: "Holiday / Break" }
  ],

  // Faculty Teaching Timetables
  facultyTimetables: {
    "Dr. Banhi Sanyal": {
      designation: "Assistant Professor",
      cabin: "CE-106",
      totalTeachingHours: "14 Hours / Week",
      weeklySchedule: [
        {
          day: "Monday",
          slots: [
            { time: "08:30 - 09:25", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-B", venue: "LHC 202" },
            { time: "11:30 - 12:25", course: "CSPC 205(P): Java OOP Lab", batch: "CS Sec-B", venue: "LAB 10" }
          ]
        },
        {
          day: "Tuesday",
          slots: [
            { time: "09:30 - 10:25", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-A", venue: "LHC 106" },
            { time: "11:00 - 01:00", course: "Faculty Consultation / Office Hours", batch: "All CS Students", venue: "CE-106", isOfficeHours: true }
          ]
        },
        {
          day: "Wednesday",
          slots: [
            { time: "10:30 - 12:25", course: "CSPC 205(P): Java OOP Lab", batch: "CS Sec-B", venue: "LAB 10" },
            { time: "02:00 - 02:55", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-A", venue: "LHC 105" },
            { time: "03:00 - 03:55", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-B", venue: "LHC 202" }
          ]
        },
        {
          day: "Thursday",
          slots: [
            { time: "11:30 - 12:25", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-B", venue: "LHC 202" },
            { time: "03:00 - 03:55", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-A", venue: "LHC 105" }
          ]
        },
        {
          day: "Friday",
          slots: [
            { time: "09:30 - 10:25", course: "CSPC 205: Object-Oriented Programming using Java", batch: "CS Sec-A", venue: "LHC 102" }
          ]
        }
      ]
    },
    "Dr. Rajesh Kumar": {
      designation: "Professor & HOD",
      cabin: "CE-204",
      totalTeachingHours: "10 Hours / Week",
      weeklySchedule: [
        { day: "Monday", slots: [{ time: "02:00 - 04:00", course: "HOD Office Hours & Research Guidance", batch: "CSE Dept", venue: "CE-204", isOfficeHours: true }] },
        { day: "Tuesday", slots: [{ time: "10:30 - 11:25", course: "Distributed Cloud Systems (Elective)", batch: "CS Final Year", venue: "LHC 204" }] },
        { day: "Wednesday", slots: [{ time: "02:00 - 04:00", course: "Department Academic Review", batch: "Faculty & PhD", venue: "CE-204", isOfficeHours: true }] },
        { day: "Thursday", slots: [{ time: "10:30 - 11:25", course: "Distributed Cloud Systems (Elective)", batch: "CS Final Year", venue: "LHC 204" }] },
        { day: "Friday", slots: [{ time: "11:30 - 12:25", course: "CSPC 205 Guest Seminar: Design Patterns", batch: "CS Sec-A & B", venue: "LHC 102" }] }
      ]
    }
  },

  // ==========================================
  // HOSTEL MESS MENUS (13 Hostels - Replicated from NITKKR DESK)
  // Preloaded: H4, H7, H10, Cauvery; Editable for all 13 hostels
  // ==========================================
  messHostels: ["H1", "H2", "H3", "H4", "H5", "H6", "H7", "H8", "H9", "H10", "Alaknanda", "Bhagirathi", "Cauvery"],

  messMenus: {
    "H4": {
      MON: {
        breakfast: { items: ["Aloo-Pyaz Paratha (max. 2)", "Chutney", "Dahi / Butter", "Tea"], extra: "Milk" },
        lunch: { items: ["White Chana", "Rice", "Roti", "Boondi Raita", "Salad", "Papad"], extra: "Ice Cream" },
        dinner: { items: ["Kadai Paneer", "Masoor Dal (less)", "Rice", "Butter", "Tandoori Naan / Roti", "Missi Roti", "Salad"], extra: "Milk, Butter" }
      },
      TUE: {
        breakfast: { items: ["Poha", "Jalebi / Namkeen", "Bread Butter / Jam", "Tea"], extra: "Milk, Sprouts" },
        lunch: { items: ["Rajma Masala", "Aloo Jeera", "Jeera Rice", "Roti", "Dahi", "Salad"], extra: "Friers" },
        dinner: { items: ["Mix Veg", "Dal Tadka", "Rice", "Roti", "Salad"], extra: "Milk, Gulab Jamun" }
      },
      WED: {
        breakfast: { items: ["Paneer Paratha / Plain Paratha", "Achaar", "Dahi", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["Kadhi Pakora", "Aloo Gobhi", "Rice", "Roti", "Salad"], extra: "Papad" },
        dinner: { items: ["Matar Paneer", "Moong Dal", "Jeera Rice", "Roti", "Salad"], extra: "Milk, Rasmalai" }
      },
      THU: {
        breakfast: { items: ["Idli Sambhar", "Coconut Chutney", "Bread Butter", "Tea"], extra: "Milk" },
        lunch: { items: ["Chole Bhature / Puri", "Jeera Rice", "Boondi Raita", "Pickle"], extra: "Ice Cream" },
        dinner: { items: ["Aloo Palak", "Arhar Dal", "Rice", "Roti", "Salad"], extra: "Milk, Custard" }
      },
      FRI: {
        breakfast: { items: ["Bedmi Puri & Aloo Sabji", "Pickle", "Tea"], extra: "Milk, Sprouts" },
        lunch: { items: ["Dal Makhani", "Bhindi Masala", "Rice", "Butter Roti", "Salad"], extra: "Raita" },
        dinner: { items: ["Shahi Paneer", "Dal Fry", "Pulao", "Tandoori Roti", "Salad"], extra: "Milk, Ice Cream" }
      },
      SAT: {
        breakfast: { items: ["Chole Kulche / Pav Bhaji", "Onion & Lemon", "Tea"], extra: "Milk" },
        lunch: { items: ["Khichdi / Tehri", "Aloo Chokha", "Dahi", "Papad", "Pickle"], extra: "Sweet Boondi" },
        dinner: { items: ["Malai Kofta", "Chana Dal", "Rice", "Roti", "Salad"], extra: "Milk, Kheer" }
      },
      SUN: {
        breakfast: { items: ["Masala Dosa", "Sambhar", "Red & Coconut Chutney", "Tea"], extra: "Milk, Coffee" },
        lunch: { items: ["Pindi Chole", "Aloo Matar", "Jeera Rice", "Naan / Roti", "Raita"], extra: "Lassi" },
        dinner: { items: ["Paneer Butter Masala", "Dal Tadka", "Veg Pulao", "Butter Naan / Roti", "Salad"], extra: "Milk, Gulab Jamun" }
      }
    },
    "H7": {
      MON: {
        breakfast: { items: ["Aloo Pyaz Paratha (2)", "Dahi", "Mint Chutney", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["Rajma", "Aloo Beans", "Steamed Rice", "Roti", "Boondi Raita", "Salad"], extra: "Papad" },
        dinner: { items: ["Kadai Paneer", "Yellow Dal", "Jeera Rice", "Butter Roti", "Salad"], extra: "Milk, Rasmalai" }
      },
      TUE: {
        breakfast: { items: ["Poha with Peanuts", "Bread Jam / Butter", "Boiled Eggs / Sprouts", "Tea"], extra: "Milk" },
        lunch: { items: ["Kala Chana", "Aloo Tamatar", "Rice", "Roti", "Curd", "Salad"], extra: "Ice Cream" },
        dinner: { items: ["Gobhi Masala", "Dal Makhani", "Rice", "Roti", "Salad"], extra: "Milk" }
      },
      WED: {
        breakfast: { items: ["Methi / Gobhi Paratha", "Butter", "Pickle", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["Kadhi Pakora", "Aloo Jeera", "Rice", "Roti", "Papad"], extra: "Boondi" },
        dinner: { items: ["Matar Paneer", "Masoor Dal", "Pulao", "Tandoori Roti", "Salad"], extra: "Milk, Ice Cream" }
      },
      THU: {
        breakfast: { items: ["Idli Vada", "Sambhar", "Coconut Chutney", "Tea"], extra: "Milk" },
        lunch: { items: ["Chole", "Aloo Bhujia", "Jeera Rice", "Roti", "Raita"], extra: "Friers" },
        dinner: { items: ["Mix Veg", "Arhar Dal Tadka", "Rice", "Roti", "Salad"], extra: "Milk, Fruit Custard" }
      },
      FRI: {
        breakfast: { items: ["Aloo Puri", "Pickle", "Halwa", "Tea"], extra: "Milk, Sprouts" },
        lunch: { items: ["Soyabean Curry", "Dal Fry", "Rice", "Roti", "Dahi"], extra: "Papad" },
        dinner: { items: ["Shahi Paneer", "Dal Panchmel", "Veg Biryani", "Butter Naan / Roti"], extra: "Milk, Gulab Jamun" }
      },
      SAT: {
        breakfast: { items: ["Pav Bhaji", "Chopped Onion & Lemon", "Tea"], extra: "Milk" },
        lunch: { items: ["Veg Tehri", "Dahi", "Aloo Papad", "Green Chutney"], extra: "Jalebi" },
        dinner: { items: ["Palak Paneer", "Chana Dal", "Rice", "Roti", "Salad"], extra: "Milk" }
      },
      SUN: {
        breakfast: { items: ["Masala Dosa", "Sambhar", "Chutney", "Tea"], extra: "Milk, Coffee" },
        lunch: { items: ["White Chole", "Bhature / Roti", "Jeera Rice", "Raita", "Salad"], extra: "Lassi" },
        dinner: { items: ["Paneer Lababdar", "Dal Tadka", "Jeera Rice", "Tandoori Naan / Roti"], extra: "Milk, Ice Cream" }
      }
    },
    "H10": {
      MON: {
        breakfast: { items: ["Aaloo Pyaz Paratha", "Green Chatni", "Tea", "Bread", "Sprouts", "Achaar / Butter / Jam"], extra: "Milk" },
        lunch: { items: ["Rajma", "Aloo Soyabean", "Jeera Rice", "Dahi", "Chapati", "Friers", "Achar", "Salad Kheera"], extra: "Milk, Ice Cream" },
        dinner: { items: ["Chana Masala", "Dahi Bhalle", "Chana Chilka Dal", "Rice", "Chapati", "Salad", "Lemon"], extra: "Milk" }
      },
      TUE: {
        breakfast: { items: ["Poha", "Namkeen", "Bread Butter / Jam", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["White Chana", "Aloo Jeera", "Rice", "Chapati", "Boondi Raita", "Salad"], extra: "Papad" },
        dinner: { items: ["Mix Veg", "Arhar Dal", "Rice", "Chapati", "Salad"], extra: "Milk, Kheer" }
      },
      WED: {
        breakfast: { items: ["Aloo Sandwich / Bread Pakora", "Ketchup", "Tea"], extra: "Milk, Sprouts" },
        lunch: { items: ["Kadhi Pakora", "Bhindi / Aloo", "Jeera Rice", "Chapati", "Salad"], extra: "Ice Cream" },
        dinner: { items: ["Kadai Paneer", "Moong Dal", "Rice", "Tandoori Roti / Chapati", "Salad"], extra: "Milk, Rasmalai" }
      },
      THU: {
        breakfast: { items: ["Idli Sambhar", "Coconut Chutney", "Bread Butter", "Tea"], extra: "Milk" },
        lunch: { items: ["Dal Makhani", "Aloo Gobhi", "Rice", "Chapati", "Dahi"], extra: "Friers" },
        dinner: { items: ["Soyabean Aloo", "Masoor Dal", "Rice", "Chapati", "Salad"], extra: "Milk, Custard" }
      },
      FRI: {
        breakfast: { items: ["Puri Bhaji", "Pickle", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["Lobia / Chana Dal", "Aloo Matar", "Rice", "Chapati", "Raita"], extra: "Papad" },
        dinner: { items: ["Paneer Butter Masala", "Dal Tadka", "Veg Pulao", "Butter Roti / Naan"], extra: "Milk, Gulab Jamun" }
      },
      SAT: {
        breakfast: { items: ["Chole Bhature / Kulche", "Onion & Pickle", "Tea"], extra: "Milk" },
        lunch: { items: ["Veg Khichdi / Tehri", "Dahi", "Papad", "Pickle"], extra: "Sweet" },
        dinner: { items: ["Aloo Palak", "Chana Dal", "Rice", "Chapati", "Salad"], extra: "Milk" }
      },
      SUN: {
        breakfast: { items: ["Masala Dosa", "Sambhar", "Chutney", "Tea"], extra: "Milk, Coffee" },
        lunch: { items: ["Pindi Chole", "Jeera Rice", "Chapati", "Boondi Raita", "Salad"], extra: "Ice Cream" },
        dinner: { items: ["Matar Paneer", "Dal Fry", "Rice", "Tandoori Naan / Roti", "Salad"], extra: "Milk, Rasgulla" }
      }
    },
    "Cauvery": {
      MON: {
        breakfast: { items: ["Poha with fried onion & less peas", "Namkeen", "Nimbu", "2 Banana per person", "Tea", "Butter & Bread", "Ketchup"], extra: "Jam, Milk" },
        lunch: { items: ["Dal Makhni / Rajma", "Rice", "Tauri ki Sabji / Soya Bean Bdi", "Butter Roti", "Dahi with Badde", "Salad-Kheera & Tomato"], extra: "Fried Mirchi" },
        dinner: { items: ["Mix Veg Sabji Fried Sukhi", "Malka Masoor Dal", "Roti", "Rice", "Salad-Nimbu & Onion"], extra: "Milk, Sponge Rasgulla" }
      },
      TUE: {
        breakfast: { items: ["Aloo Paratha", "Dahi", "Green Chutney", "Tea"], extra: "Milk, Jam" },
        lunch: { items: ["White Chole", "Aloo Jeera", "Rice", "Roti", "Boondi Raita"], extra: "Papad" },
        dinner: { items: ["Kadai Paneer", "Yellow Dal", "Rice", "Roti", "Salad"], extra: "Milk" }
      },
      WED: {
        breakfast: { items: ["Idli Sambhar", "Coconut Chutney", "Bread Butter", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["Kadhi Pakora", "Aloo Gobhi", "Rice", "Roti", "Salad"], extra: "Ice Cream" },
        dinner: { items: ["Matar Paneer", "Arhar Dal", "Jeera Rice", "Roti", "Salad"], extra: "Milk, Gulab Jamun" }
      },
      THU: {
        breakfast: { items: ["Vermicelli Upma / Sewai", "Bread Jam", "Sprouts", "Tea"], extra: "Milk" },
        lunch: { items: ["Rajma Masala", "Bhindi Fry", "Rice", "Roti", "Curd"], extra: "Papad" },
        dinner: { items: ["Aloo Matar", "Dal Tadka", "Rice", "Roti", "Salad"], extra: "Milk, Custard" }
      },
      FRI: {
        breakfast: { items: ["Puri & Aloo Sabji", "Pickle", "Tea"], extra: "Milk, Banana" },
        lunch: { items: ["Chana Dal", "Mix Veg", "Rice", "Roti", "Raita"], extra: "Friers" },
        dinner: { items: ["Shahi Paneer", "Dal Makhani", "Veg Pulao", "Butter Roti / Naan"], extra: "Milk, Rasmalai" }
      },
      SAT: {
        breakfast: { items: ["Pav Bhaji", "Onion & Lemon", "Tea"], extra: "Milk" },
        lunch: { items: ["Veg Tehri", "Dahi", "Papad", "Pickle"], extra: "Boondi" },
        dinner: { items: ["Palak Corn / Aloo Palak", "Moong Dal", "Rice", "Roti", "Salad"], extra: "Milk" }
      },
      SUN: {
        breakfast: { items: ["Masala Dosa", "Sambhar", "Chutney", "Tea"], extra: "Milk, Coffee" },
        lunch: { items: ["Chole Bhature", "Jeera Rice", "Raita", "Salad"], extra: "Lassi" },
        dinner: { items: ["Paneer Butter Masala", "Dal Fry", "Rice", "Naan / Roti", "Salad"], extra: "Milk, Ice Cream" }
      }
    }
  },

  // ==========================================
  // PYQs (PREVIOUS YEAR QUESTIONS - NITKKR DESK ARCHIVE)
  // ==========================================
  pyqPapers: [
    {
      id: "pyq-csic-101-end-2024",
      code: "CSIC-101",
      subject: "C Programming",
      examType: "END SEM",
      session: "2024",
      year: "1",
      semester: "1",
      branches: ["CS", "IT", "AIML", "AIDS"],
      pdfUrl: "https://nitkkr-desk.vercel.app/pyq/pdfs/2024_Sem1_CSIC-101_END_SEM_C_Programming_a222d3.pdf",
      topics: ["Pointers & Dynamic Memory Allocation", "Recursion & Functions", "Structures & Unions", "File Handling in C", "Arrays & Strings"]
    },
    {
      id: "pyq-csic-101-mst1-2024",
      code: "CSIC-101",
      subject: "C Programming",
      examType: "MST 1",
      session: "2024",
      year: "1",
      semester: "1",
      branches: ["CS", "IT", "AIML", "AIDS"],
      topics: ["Control Flow & Loops", "Bitwise Operators", "1D & 2D Arrays", "Storage Classes"]
    },
    {
      id: "pyq-csic-101-mst2-2024",
      code: "CSIC-101",
      subject: "C Programming",
      examType: "MST 2",
      session: "2024",
      year: "1",
      semester: "1",
      branches: ["CS", "IT", "AIML", "AIDS"],
      topics: ["Functions & Call by Reference", "Pointer Arithmetic", "String Library Functions"]
    },
    {
      id: "pyq-chic-101-end-2024",
      code: "CHIC-101",
      subject: "Environmental Chemistry",
      examType: "END SEM",
      session: "2024",
      year: "1",
      semester: "1",
      branches: ["CS", "IT", "AIML", "AIDS"],
      topics: ["Water Treatment & Hardness", "Green Chemistry", "Polymer Chemistry", "Corrosion & Control"]
    },
    {
      id: "pyq-cspc-100-mst1-2025",
      code: "CSPC-100 / ITPC-100 / AIPC-100",
      subject: "Data Structures",
      examType: "MST 1",
      session: "2025",
      year: "1",
      semester: "2",
      branches: ["CS", "IT", "AIML"],
      topics: ["Asymptotic Complexity", "Linked Lists (Singly, Doubly, Circular)", "Stacks & Queues", "Infix to Postfix Conversion"]
    },
    {
      id: "pyq-cspc-100-end-2025",
      code: "CSPC-100 / ITPC-100 / AIPC-100",
      subject: "Data Structures",
      examType: "END SEM",
      session: "2025",
      year: "1",
      semester: "2",
      branches: ["CS", "IT", "AIML", "AIDS"],
      topics: ["Binary Search Trees & AVL Rotations", "B-Trees", "BFS & DFS Graph Traversals", "Hashing & Collision Resolution"]
    },
    {
      id: "pyq-cspc-201-end-2025",
      code: "CSPC-201 / DSPC-203",
      subject: "Design and Analysis of Algorithms",
      examType: "END SEM",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["CS", "IT", "AIML", "AIDS"],
      pdfUrl: "pyq/CSPC201_DSPC203_DAA_END_SEM_2025.pdf",
      topics: ["Master Theorem & Recurrences", "0/1 Knapsack & Matrix Chain DP", "Dijkstra & Bellman-Ford", "NP-Completeness & Reductions"]
    },
    {
      id: "pyq-cspc-201-mst1-2025",
      code: "CSPC-201 / ITPC-201",
      subject: "Design and Analysis of Algorithms",
      examType: "MST 1",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["CS", "IT", "AIML", "AIDS"],
      topics: ["Asymptotic Notations", "Merge Sort & Quick Sort", "Strassen's Matrix Multiplication"]
    },
    {
      id: "pyq-cspc-205-mst1-2025",
      code: "CSPC-205 / ITPC-205",
      subject: "Object-Oriented Programming using Java",
      examType: "MST 1",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["CS", "IT"],
      topics: ["JVM & Bytecode", "Inheritance & Dynamic Method Dispatch", "Interfaces & Abstract Classes", "Packages & Access Specifiers"]
    },
    {
      id: "pyq-cspc-205-mst2-2025",
      code: "CSPC-205 / ITPC-205",
      subject: "Object-Oriented Programming using Java",
      examType: "MST 2",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["CS", "IT"],
      topics: ["Checked vs Unchecked Exceptions", "Multithreading & Synchronization", "ReentrantLock & Producer-Consumer"]
    },
    {
      id: "pyq-cspc-205-end-2025",
      code: "CSPC-205 / ITPC-205",
      subject: "Object-Oriented Programming using Java",
      examType: "END SEM",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["CS", "IT"],
      topics: ["Collections Framework (HashMap, TreeSet)", "Generics & Lambda Expressions", "File I/O & Serialization", "JDBC PreparedStatement"]
    },
    {
      id: "pyq-cspc-203-mst1-2025",
      code: "CSPC-203 / ITPC-203 / DSPC-205",
      subject: "Computer Organization and Architecture",
      examType: "MST 1",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["CS", "IT", "AIDS"],
      topics: ["Booth's Multiplication Algorithm", "IEEE 754 Floating Point", "Addressing Modes & Instruction Formats"]
    },
    {
      id: "pyq-aipc-201-mst1-2025",
      code: "AIPC-201",
      subject: "Knowledge Representation & Problem Searching",
      examType: "MST 1",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["AIML"],
      topics: ["State Space Search", "A* & IDA* Heuristics", "Minimax & Alpha-Beta Pruning"]
    },
    {
      id: "pyq-dspc-201-end-2025",
      code: "DSPC-201",
      subject: "Foundations of Data Science",
      examType: "END SEM",
      session: "2025",
      year: "2",
      semester: "3",
      branches: ["AIDS"],
      topics: ["Hypothesis Testing & p-values", "PCA & Dimensionality Reduction", "Linear & Logistic Regression"]
    },
    {
      id: "pyq-aipc-202-end-2026",
      code: "AIPC-202 / ITPC-200 / CSPC-200",
      subject: "Operating System (OS)",
      examType: "END SEM",
      session: "2026",
      year: "2",
      semester: "4",
      branches: ["CS", "IT", "AIML"],
      topics: ["CPU Scheduling Algorithms", "Deadlocks & Banker's Algorithm", "Paging, Segmentation & Page Replacement", "Disk Scheduling"]
    },
    {
      id: "pyq-cspc-dwm-mst1-2025",
      code: "CSPC-301",
      subject: "Data Warehousing and Data Mining",
      examType: "MST 1",
      session: "2025",
      year: "3",
      semester: "5",
      branches: ["CS"],
      topics: ["OLAP Cubes & Star/Snowflake Schema", "Apriori Frequent Itemsets", "Decision Trees & Naive Bayes"]
    }
  ],

  // ==========================================
  // CAMPUS & KURUKSHETRA PLACES DIRECTORY
  // ==========================================
  campusPlaces: [
    { name: "Lecture Hall Complex (LHC)", tab: "CAMPUS", category: "ACADEMIC", desc: "LHC 101-306 classrooms for CS, IT, AIML, AIDS lectures.", query: "Lecture Hall Complex NIT Kurukshetra" },
    { name: "Computer Engineering Department Block", tab: "CAMPUS", category: "ACADEMIC", desc: "Faculty cabins (CE-104 to CE-208), HOD Office, and Labs 1-10.", query: "Computer Engineering Department NIT Kurukshetra" },
    { name: "Center of Computing & Networking (CCN)", tab: "CAMPUS", category: "ACADEMIC", desc: "Campus Wi-Fi hub, high-speed labs, and M-305/306 terminals.", query: "CCN NIT Kurukshetra" },
    { name: "Central Library", tab: "CAMPUS", category: "ACADEMIC", desc: "Open 08:30 AM - 10:00 PM (Midnight during exams).", query: "Central Library NIT Kurukshetra" },
    { name: "Golden Jubilee Administrative Block", tab: "CAMPUS", category: "ADMINISTRATION", desc: "Registrar, Dean Academic Affairs, Examination & Accounts.", query: "Administrative Block NIT Kurukshetra" },
    { name: "Student Activity Center (SAC) & OAT", tab: "CAMPUS", category: "SPORTS", desc: "Clubs, Confluence & Techspardha venues, DSW office.", query: "SAC NIT Kurukshetra" },
    { name: "Central Sports Complex & Gym", tab: "CAMPUS", category: "SPORTS", desc: "Cricket ground, synthetic track, gym, basketball & badminton courts.", query: "Sports Complex NIT Kurukshetra" },
    { name: "Senate Hall & T&P Cell", tab: "CAMPUS", category: "ADMINISTRATION", desc: "Training & Placement Cell, campus interviews & seminars.", query: "Senate Hall NIT Kurukshetra" },
    { name: "Hostels H1 - H11 (Boys)", tab: "CAMPUS", category: "HOSTELS", desc: "Boys hostels including Mega Hostel H10 & H11, H4, H7.", query: "Hostel 10 NIT Kurukshetra" },
    { name: "Kalpana Chawla, Bhagirathi, Cauvery & Alaknanda Bhawans", tab: "CAMPUS", category: "HOSTELS", desc: "Girls hostels with dedicated mess & reading rooms.", query: "Kalpana Chawla Bhawan NIT Kurukshetra" },
    { name: "NIT Market & Nescafe / Amul Parlour", tab: "CAMPUS", category: "FOOD & MARKET", desc: "Stationery, photocopy, snacks, night canteen & SBI ATM.", query: "NIT Kurukshetra Market" },
    { name: "Health Centre (Dispensary)", tab: "CAMPUS", category: "ADMINISTRATION", desc: "24x7 campus medical aid & ambulance service.", query: "Health Centre NIT Kurukshetra" },
    { name: "Kurukshetra Junction Railway Station", tab: "KURUKSHETRA", category: "TRANSIT", desc: "Main railway station (~6 km from NIT KKR Gate).", query: "Kurukshetra Junction Railway Station" },
    { name: "New Bus Stand Kurukshetra", tab: "KURUKSHETRA", category: "TRANSIT", desc: "Haryana Roadways & intercity buses (~5 km).", query: "New Bus Stand Kurukshetra" },
    { name: "Pipli Chowk (NH-44)", tab: "KURUKSHETRA", category: "TRANSIT", desc: "Delhi-Chandigarh highway bus stop (~8 km).", query: "Pipli Chowk Kurukshetra" },
    { name: "Brahma Sarovar", tab: "KURUKSHETRA", category: "HERITAGE", desc: "Historic sacred water tank & evening aarti (~4 km).", query: "Brahma Sarovar Kurukshetra" },
    { name: "LNJP Civil Hospital", tab: "KURUKSHETRA", category: "EMERGENCY", desc: "District civil hospital (~5.5 km).", query: "LNJP Hospital Kurukshetra" }
  ],

  // Subject-wise attendance tracker defaults
  studentAttendance: [
    { code: "CSPC-205", subject: "Object-Oriented Programming using Java", attended: 24, total: 27 },
    { code: "CSPC-201", subject: "Design and Analysis of Algorithms", attended: 22, total: 26 },
    { code: "CSPC-203", subject: "Computer Organization and Architecture", attended: 19, total: 24 },
    { code: "CSPC-207", subject: "Software Engineering", attended: 21, total: 25 },
    { code: "CSPC-209", subject: "IoT Programming", attended: 14, total: 18 },
    { code: "MAIC-201", subject: "Mathematics III", attended: 23, total: 26 }
  ]
};

window.NIT_INITIAL_DATA = INITIAL_DATA;
