#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <stdint.h>
#include <time.h>
#include <emscripten.h>

#define MAX_RECORDS 256
#define MAX_CLINICS_CAP 64
#define MAX_DOCTORS 120
#define MAX_DOC_AUTH 150
#define MAX_DOC_SLOTS 32
#define MAX_EXAMS 256
#define MAX_PRESCS 256
#define MAX_TESTS 256
#define PBKDF2_ITER 120000
#define MAX_NODES 7
#define INF 1000000000
#define ALPHABET_SIZE 27
#define JSON_BUF_CAP 262144

/* ===================== 7 Temel Veri Yapisi & Yardimci Yapilar ===================== */

typedef struct ClinicUnit {
    int clinicId;
    char name[80];
    char desc[256];
    int active;
} ClinicUnit;

typedef struct Patient {
    int id;
    char name[64];
    int age;
    char tc[16];
    char phone[24];
    char email[80];
    char bloodType[8];
    char address[128];
    struct Patient *left;
    struct Patient *right;
    int height;
} Patient;

typedef struct Doctor {
    int docId;
    int clinicIndex;
    char name[64];
    int seniority;
    char phone[24];
} Doctor;

typedef struct Appointment {
    int appId;
    int patientId;
    int doctorId;
    int clinicId;
    char clinic[80];
    char doctor[64];
    char date[16];
    int timeSlot;
    char status[24];
    char channel[16];
} Appointment;

typedef struct Examination {
    int examId;
    int patientId;
    int doctorId;
    int clinicId;
    int appointmentId;
    char date[16];
    char complaint[160];
    char diagnosis[160];
    char notes[384];
} Examination;

typedef struct Prescription {
    int prescId;
    int examId;
    int patientId;
    int doctorId;
    char date[16];
    char medications[256];
    char dosage[160];
    char notes[256];
} Prescription;

typedef struct LabTest {
    int testId;
    int patientId;
    int doctorId;
    int clinicId;
    char date[16];
    char category[48];
    char title[96];
    char resultValue[96];
    char referenceRange[64];
    char summary[320];
    char status[24];
} LabTest;

typedef struct OnlineApp {
    int appId;
    int patientId;
    int doctorId;
    int clinicId;
    char clinic[80];
    char doctor[64];
    char dateISO[12];
    char day[44];
    char time[8];
    char patientName[64];
    char tc[16];
    char status[24];
} OnlineApp;

/* Poliklinik ve Online Randevu Geri Al / Yinele Yigin Kaydi */
typedef struct Action {
    char type[16]; /* "ADD", "DELETE", "ADD_ONLINE", "DEL_ONLINE" */
    Appointment app;
    OnlineApp oapp;
} Action;

typedef struct Stack {
    Action items[MAX_RECORDS];
    int top;
} Stack;

typedef struct QueueItem {
    int patientId;
    char name[64];
    char clinic[80];
    int priority;
    int seq;
} QueueItem;

typedef struct Queue {
    QueueItem items[MAX_RECORDS];
    int front;
    int rear;
    int count;
} Queue;

typedef struct MinHeap {
    QueueItem items[MAX_RECORDS];
    int size;
    int nextSeq;
} MinHeap;

typedef struct IdNode {
    int id;
    struct IdNode *next;
} IdNode;

typedef struct TrieNode {
    struct TrieNode *children[ALPHABET_SIZE];
    int isEnd;
    IdNode *ids;
} TrieNode;

typedef struct CatEntry {
    int kind;
    int refId;
    struct CatEntry *next;
} CatEntry;

typedef struct CatalogTrieNode {
    struct CatalogTrieNode *children[ALPHABET_SIZE];
    CatEntry *entries;
} CatalogTrieNode;

typedef struct UserAccount {
    int patientId;
    char name[64];
    char email[80];
    char salt[33];
    char hash[65];
} UserAccount;

typedef struct AdminAccount {
    int exists;
    char email[80];
    char salt[33];
    char hash[65];
    char name[64];
    char phone[24];
} AdminAccount;

typedef struct DocAuth {
    int docId;
    char email[80];
    char salt[33];
    char hash[65];
} DocAuth;

typedef struct DocSchedule {
    int docId;
    int seeded;
    int morningSlots[MAX_DOC_SLOTS];
    int morningCount;
    int afternoonSlots[MAX_DOC_SLOTS];
    int afternoonCount;
    int offDays[7];
} DocSchedule;

/* ===================== Global Durum ===================== */

static const char *DEFAULT_CLINIC_NAMES[21] = {
    "Ağız ve Diş Hastalıkları",
    "Anesteziyoloji ve Reanimasyon",
    "Beslenme ve Diyetetik",
    "Beyin ve Sinir Cerrahisi",
    "Çocuk Cerrahisi",
    "Çocuk Sağlığı ve Hastalıkları",
    "Dahiliye (İç Hastalıkları)",
    "Deri ve Zührevi Hastalıklar",
    "Enfeksiyon Hastalıkları ve Klinik Mikrobiyoloji",
    "Erişkin Ruh Sağlığı ve Hastalıkları",
    "Fizik Tedavi ve Rehabilitasyon",
    "Genel Cerrahi",
    "Göğüs Hastalıkları",
    "Göz Hastalıkları",
    "Kadın Hastalıkları ve Doğum",
    "Kardiyoloji",
    "Kulak Burun Boğaz Hastalıkları",
    "Nöroloji",
    "Ortopedi ve Travmatoloji",
    "Plastik ve Rekonstrüktif Cerrahi",
    "Üroloji"
};

ClinicUnit clinicUnits[MAX_CLINICS_CAP];
int clinicCount = 0;

Patient *patientRoot = NULL;
Appointment appointments[MAX_RECORDS];
int appCount = 0;

Examination exams[MAX_EXAMS];
int examCount = 0;

Prescription prescs[MAX_PRESCS];
int prescCount = 0;

LabTest labTests[MAX_TESTS];
int labTestCount = 0;

static int nextPatientSeq = 2001;
static int nextExamSeq = 3001;
static int nextPrescSeq = 4001;
static int nextTestSeq = 6001;
static int nextAppSeq = 5100;

static Appointment mergeL[MAX_RECORDS];
static Appointment mergeR[MAX_RECORDS];

Stack undoStack;
Stack redoStack;
static int historyDirty = 0;

Queue waitingQueue;
MinHeap triageHeap;
TrieNode *trieRoot = NULL;
CatalogTrieNode *catalogTrieRoot = NULL;

char jsonBuffer[JSON_BUF_CAP];

OnlineApp onlineApps[MAX_RECORDS];
int onlineCount = 0;

UserAccount accounts[MAX_RECORDS];
int accountCount = 0;

AdminAccount adminAcc = {0, "", "", "", "Sistem Yöneticisi", ""};

DocAuth docAuths[MAX_DOC_AUTH];
int docAuthCount = 0;

static DocSchedule docSchedules[MAX_DOCTORS];
static int docScheduleCount = 0;

Doctor doctors[MAX_DOCTORS] = {
    {101,0,"Dt. Selin Aydin",6,""},{102,0,"Prof. Dr. Kerem Yildiz",18,""},
    {103,1,"Uzm. Dr. Burak Kaya",9,""},{104,1,"Doc. Dr. Deniz Arslan",15,""},
    {105,2,"Dyt. Elif Celik",4,""},{106,2,"Uzm. Dyt. Mert Ozturk",11,""},
    {107,3,"Op. Dr. Hakan Demir",8,""},{108,3,"Prof. Dr. Ahmet Yilmaz",24,""},{109,3,"Doc. Dr. Ece Sahin",16,""},
    {110,4,"Op. Dr. Emre Koc",10,""},{111,4,"Prof. Dr. Zeynep Aksoy",21,""},
    {112,5,"Uzm. Dr. Ayse Kurt",7,""},{113,5,"Prof. Dr. Mustafa Ozkan",22,""},{114,5,"Doc. Dr. Gizem Yilmaz",13,""},
    {115,6,"Uzm. Dr. Ali Vural",5,""},{116,6,"Prof. Dr. Fatma Karahan",20,""},{117,6,"Doc. Dr. Onur Tas",14,""},
    {118,7,"Uzm. Dr. Ceren Bulut",6,""},{119,7,"Doc. Dr. Serkan Dogan",15,""},
    {120,8,"Uzm. Dr. Tuba Erdem",8,""},{121,8,"Prof. Dr. Ismail Keskin",19,""},
    {122,9,"Uzm. Dr. Melis Acar",7,""},{123,9,"Prof. Dr. Kemal Polat",23,""},
    {124,10,"Uzm. Dr. Sinan Cetin",9,""},{125,10,"Doc. Dr. Pinar Yavuz",14,""},
    {126,11,"Op. Dr. Volkan Tekin",11,""},{127,11,"Prof. Dr. Hasan Bozkurt",25,""},{128,11,"Doc. Dr. Esra Kaplan",17,""},
    {129,12,"Uzm. Dr. Gamze Tuncer",6,""},{130,12,"Prof. Dr. Omer Faruk Sen",18,""},
    {131,13,"Op. Dr. Berkay Yalcin",8,""},{132,13,"Prof. Dr. Nilufer Uysal",21,""},{133,13,"Doc. Dr. Kaan Gunes",12,""},
    {134,14,"Op. Dr. Derya Korkmaz",10,""},{135,14,"Prof. Dr. Sibel Ozdemir",22,""},
    {136,15,"Uzm. Dr. Tarik Avci",7,""},{137,15,"Prof. Dr. Mehmet Eren",26,""},{138,15,"Doc. Dr. Busra Cinar",15,""},
    {139,16,"Op. Dr. Yunus Emre Kilic",9,""},{140,16,"Prof. Dr. Levent Sari",19,""},
    {141,17,"Uzm. Dr. Irem Ak",5,""},{142,17,"Prof. Dr. Cengizhan Kara",20,""},
    {143,18,"Op. Dr. Gokhan Yuksel",10,""},{144,18,"Prof. Dr. Erhan Yildirim",23,""},{145,18,"Doc. Dr. Ugur Aslan",16,""},
    {146,19,"Op. Dr. Nazli Soylu",8,""},{147,19,"Prof. Dr. Koray Bayrak",17,""},
    {148,20,"Op. Dr. Furkan Duman",6,""},{149,20,"Prof. Dr. Orhan Guler",21,""}
};

int doctorCount = 49;

const char *nodeNames[MAX_NODES] = {
    "Ana Giriş", "Acil Servis", "Dahiliye", "MR / BT", "Çocuk", "Ortopedi", "Cerrahi"
};

int graph[MAX_NODES][MAX_NODES] = {
    {0,65,45,95,0,0,0},
    {65,0,55,0,110,0,0},
    {45,55,0,70,60,0,0},
    {95,0,70,0,0,85,0},
    {0,110,60,0,0,50,90},
    {0,0,0,85,50,0,55},
    {0,0,0,0,90,55,0}
};

static int blockedEdge[MAX_NODES][MAX_NODES];

static int sesActive = 0;
static double sesExp = 0;
static char sesRole[16] = "";
static char sesEmail[80] = "";
static char sesName[80] = "";
static char sesDoc[80] = "";
static int sesDocId = 0;
static int sesPatientId = 0;
static int sesClinicId = -1;
static char sesBuf[768];

/* ===================== Guvenli Metin & JSON Yardimcilari ===================== */

static void safeCopy(char *dst, size_t cap, const char *src) {
    if (!dst || cap == 0) return;
    if (!src) { dst[0] = '\0'; return; }
    strncpy(dst, src, cap - 1);
    dst[cap - 1] = '\0';
}

static int japp(char *dst, int cap, int off, const char *s) {
    if (!s || off >= cap - 1) return off;
    int n = (int)strlen(s);
    if (off + n >= cap) n = cap - 1 - off;
    if (n > 0) { memcpy(dst + off, s, (size_t)n); off += n; }
    dst[off] = '\0';
    return off;
}

static int jappEsc(char *dst, int cap, int off, const char *src) {
    if (!src) src = "";
    for (size_t i = 0; src[i] != '\0' && off + 6 < cap; i++) {
        unsigned char c = (unsigned char)src[i];
        if (c == '"' || c == '\\') { dst[off++] = '\\'; dst[off++] = (char)c; }
        else if (c == '\n') { dst[off++] = '\\'; dst[off++] = 'n'; }
        else if (c == '\r') { dst[off++] = '\\'; dst[off++] = 'r'; }
        else if (c == '\t') { dst[off++] = '\\'; dst[off++] = 't'; }
        else if (c < 0x20) { dst[off++] = ' '; }
        else { dst[off++] = (char)c; }
    }
    dst[off] = '\0';
    return off;
}

static int jappInt(char *dst, int cap, int off, int val) {
    char tmp[32];
    snprintf(tmp, sizeof tmp, "%d", val);
    return japp(dst, cap, off, tmp);
}

static int jappDouble(char *dst, int cap, int off, double val) {
    char tmp[48];
    snprintf(tmp, sizeof tmp, "%.3f", val);
    return japp(dst, cap, off, tmp);
}

static void jsonCopy(char *dst, size_t cap, const char *src) {
    if (cap == 0) return;
    dst[0] = '\0';
    jappEsc(dst, (int)cap, 0, src);
}

static int strEqCI(const char *a, const char *b) {
    if (!a || !b) return 0;
    while (*a && *b) {
        if (tolower((unsigned char)*a) != tolower((unsigned char)*b)) return 0;
        a++; b++;
    }
    return *a == '\0' && *b == '\0';
}

static void normalizeTurkishAscii(const char *src, char *dst, size_t cap) {
    size_t o = 0;
    if (!src || cap == 0) { if (cap > 0) dst[0] = '\0'; return; }
    for (size_t i = 0; src[i] != '\0' && o + 1 < cap; ) {
        unsigned char c = (unsigned char)src[i];
        if (c < 128) {
            if (c == ' ') dst[o++] = ' ';
            else if (c >= 'A' && c <= 'Z') dst[o++] = (char)(c - 'A' + 'a');
            else if (c >= 'a' && c <= 'z') dst[o++] = (char)c;
            else dst[o++] = ' ';
            i++;
        } else if ((c == 0xC3 || c == 0xC4 || c == 0xC5) && src[i + 1] != '\0') {
            unsigned char c2 = (unsigned char)src[i + 1];
            char mapped = 0;
            if (c == 0xC3) {
                if (c2 == 0x87 || c2 == 0xA7) mapped = 'c';
                else if (c2 == 0x96 || c2 == 0xB6) mapped = 'o';
                else if (c2 == 0x9C || c2 == 0xBC) mapped = 'u';
            } else if (c == 0xC4) {
                if (c2 == 0x9E || c2 == 0x9F) mapped = 'g';
                else if (c2 == 0xB0 || c2 == 0xB1) mapped = 'i';
            } else if (c == 0xC5) {
                if (c2 == 0x9E || c2 == 0x9F) mapped = 's';
            }
            if (mapped) dst[o++] = mapped;
            i += 2;
        } else { i++; }
    }
    dst[o] = '\0';
}

static int charToIdx(char c) {
    if (c == ' ') return 26;
    if (c >= 'a' && c <= 'z') return c - 'a';
    if (c >= 'A' && c <= 'Z') return c - 'A';
    return -1;
}

static const char* clinicNameById(int cid) {
    if (cid >= 0 && cid < clinicCount && clinicUnits[cid].active) return clinicUnits[cid].name;
    return "";
}

static int findClinicIdByName(const char *name) {
    if (!name || !name[0]) return 0;
    for (int i = 0; i < clinicCount; i++) {
        if (clinicUnits[i].active && strcmp(clinicUnits[i].name, name) == 0) return i;
    }
    return 0;
}

static int findDoctorIndexById(int docId) {
    for (int i = 0; i < doctorCount; i++) if (doctors[i].docId == docId) return i;
    return -1;
}

static int findDoctorIdByName(const char *name) {
    if (!name || !name[0]) return 0;
    for (int i = 0; i < doctorCount; i++) if (strcmp(doctors[i].name, name) == 0) return doctors[i].docId;
    return 0;
}

static const char* doctorNameById(int docId) {
    int idx = findDoctorIndexById(docId);
    return (idx >= 0) ? doctors[idx].name : "";
}

static int isSessionValid() {
    if (!sesActive) return 0;
    if ((double)time(NULL) >= sesExp) { sesActive = 0; return 0; }
    return 1;
}

static int isRoleAdmin()  { return isSessionValid() && strcmp(sesRole, "admin") == 0; }
static int isRoleDoctor() { return isSessionValid() && strcmp(sesRole, "doctor") == 0; }
static int isRoleUser()   { return isSessionValid() && strcmp(sesRole, "user") == 0; }

/* ===================== QuickSort (Doktor Kidemi) ===================== */

int partitionDoctors(Doctor arr[], int low, int high) {
    int pivot = arr[high].seniority, i = low - 1;
    for (int j = low; j < high; j++) {
        if (arr[j].seniority > pivot) {
            i++; Doctor t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
    }
    Doctor t = arr[i + 1]; arr[i + 1] = arr[high]; arr[high] = t;
    return i + 1;
}

void quickSortDoctors(Doctor arr[], int low, int high) {
    if (low < high) {
        int pi = partitionDoctors(arr, low, high);
        quickSortDoctors(arr, low, pi - 1);
        quickSortDoctors(arr, pi + 1, high);
    }
}

/* ===================== AVL Agaci (Hastalar) ===================== */

int maxVal(int a, int b) { return (a > b) ? a : b; }
int height(Patient *n) { return (n == NULL) ? 0 : n->height; }

Patient* createPatient(int id, const char *name, int age) {
    Patient *node = (Patient*)calloc(1, sizeof(Patient));
    if (!node) return NULL;
    node->id = id;
    safeCopy(node->name, sizeof node->name, name);
    node->age = age > 0 ? age : 30;
    node->height = 1;
    if (id >= nextPatientSeq) nextPatientSeq = id + 1;
    return node;
}

Patient* rightRotate(Patient *y) {
    Patient *x = y->left, *T2 = x->right;
    x->right = y; y->left = T2;
    y->height = maxVal(height(y->left), height(y->right)) + 1;
    x->height = maxVal(height(x->left), height(x->right)) + 1;
    return x;
}

Patient* leftRotate(Patient *x) {
    Patient *y = x->right, *T2 = y->left;
    y->left = x; x->right = T2;
    x->height = maxVal(height(x->left), height(x->right)) + 1;
    y->height = maxVal(height(y->left), height(y->right)) + 1;
    return y;
}

int getBalance(Patient *n) { return (n == NULL) ? 0 : height(n->left) - height(n->right); }

Patient* insertAVL(Patient *node, int id, const char *name, int age) {
    if (node == NULL) return createPatient(id, name, age);
    if (id < node->id) node->left = insertAVL(node->left, id, name, age);
    else if (id > node->id) node->right = insertAVL(node->right, id, name, age);
    else return node;

    node->height = 1 + maxVal(height(node->left), height(node->right));
    int balance = getBalance(node);

    if (balance > 1 && id < node->left->id) return rightRotate(node);
    if (balance < -1 && id > node->right->id) return leftRotate(node);
    if (balance > 1 && id > node->left->id) { node->left = leftRotate(node->left); return rightRotate(node); }
    if (balance < -1 && id < node->right->id) { node->right = rightRotate(node->right); return leftRotate(node); }
    return node;
}

Patient* searchAVL(Patient *root, int id) {
    if (root == NULL || root->id == id) return root;
    return (id < root->id) ? searchAVL(root->left, id) : searchAVL(root->right, id);
}

static Patient* searchAVLByEmail(Patient *root, const char *email) {
    if (!root || !email || !email[0]) return NULL;
    if (strEqCI(root->email, email)) return root;
    Patient *l = searchAVLByEmail(root->left, email);
    return l ? l : searchAVLByEmail(root->right, email);
}

static Patient* searchAVLByTc(Patient *root, const char *tc) {
    if (!root || !tc || !tc[0]) return NULL;
    if (strcmp(root->tc, tc) == 0) return root;
    Patient *l = searchAVLByTc(root->left, tc);
    return l ? l : searchAVLByTc(root->right, tc);
}

Patient* minValueNode(Patient *node) {
    Patient *cur = node;
    while (cur->left != NULL) cur = cur->left;
    return cur;
}

Patient* deleteAVL(Patient *root, int id) {
    if (root == NULL) return root;
    if (id < root->id) root->left = deleteAVL(root->left, id);
    else if (id > root->id) root->right = deleteAVL(root->right, id);
    else {
        if (!root->left || !root->right) {
            Patient *temp = root->left ? root->left : root->right;
            if (!temp) { temp = root; root = NULL; }
            else *root = *temp;
            free(temp);
        } else {
            Patient *temp = minValueNode(root->right);
            root->id = temp->id;
            safeCopy(root->name, sizeof root->name, temp->name);
            root->age = temp->age;
            safeCopy(root->tc, sizeof root->tc, temp->tc);
            safeCopy(root->phone, sizeof root->phone, temp->phone);
            safeCopy(root->email, sizeof root->email, temp->email);
            safeCopy(root->bloodType, sizeof root->bloodType, temp->bloodType);
            safeCopy(root->address, sizeof root->address, temp->address);
            root->right = deleteAVL(root->right, temp->id);
        }
    }
    if (!root) return root;
    root->height = 1 + maxVal(height(root->left), height(root->right));
    int balance = getBalance(root);
    if (balance > 1 && getBalance(root->left) >= 0) return rightRotate(root);
    if (balance > 1 && getBalance(root->left) < 0) { root->left = leftRotate(root->left); return rightRotate(root); }
    if (balance < -1 && getBalance(root->right) <= 0) return leftRotate(root);
    if (balance < -1 && getBalance(root->right) > 0) { root->right = rightRotate(root->right); return leftRotate(root); }
    return root;
}

static void freeAVL(Patient *root) { if (!root) return; freeAVL(root->left); freeAVL(root->right); free(root); }
static int countAVL(Patient *root) { return !root ? 0 : 1 + countAVL(root->left) + countAVL(root->right); }

static int appendPatientJson(char *dst, int cap, int off, Patient *p) {
    off = japp(dst, cap, off, "{\"id\":"); off = jappInt(dst, cap, off, p->id);
    off = japp(dst, cap, off, ",\"name\":\""); off = jappEsc(dst, cap, off, p->name);
    off = japp(dst, cap, off, "\",\"age\":"); off = jappInt(dst, cap, off, p->age);
    off = japp(dst, cap, off, ",\"tc\":\""); off = jappEsc(dst, cap, off, p->tc);
    off = japp(dst, cap, off, "\",\"phone\":\""); off = jappEsc(dst, cap, off, p->phone);
    off = japp(dst, cap, off, "\",\"email\":\""); off = jappEsc(dst, cap, off, p->email);
    off = japp(dst, cap, off, "\",\"bloodType\":\""); off = jappEsc(dst, cap, off, p->bloodType);
    off = japp(dst, cap, off, "\",\"address\":\""); off = jappEsc(dst, cap, off, p->address);
    off = japp(dst, cap, off, "\"}");
    return off;
}

static void inorderToJson(Patient *root, int *first, int *off) {
    if (!root) return;
    inorderToJson(root->left, first, off);
    if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
    *first = 0;
    *off = appendPatientJson(jsonBuffer, JSON_BUF_CAP, *off, root);
    inorderToJson(root->right, first, off);
}

/* ===================== Stack / Queue / Min-Heap ===================== */

void initStack(Stack *s) { s->top = -1; }
void push(Stack *s, Action act) { if (s->top < MAX_RECORDS - 1) s->items[++(s->top)] = act; }
Action pop(Stack *s) {
    Action empty;
    memset(&empty, 0, sizeof empty);
    safeCopy(empty.type, sizeof empty.type, "NONE");
    return (s->top == -1) ? empty : s->items[(s->top)--];
}

void initQueue(Queue *q) { q->front = 0; q->rear = -1; q->count = 0; }
int enqueue(Queue *q, QueueItem item) { if (q->count >= MAX_RECORDS) return 0; q->rear = (q->rear + 1) % MAX_RECORDS; q->items[q->rear] = item; q->count++; return 1; }
int dequeue(Queue *q, QueueItem *out) { if (q->count <= 0) return 0; *out = q->items[q->front]; q->front = (q->front + 1) % MAX_RECORDS; q->count--; return 1; }

static void initMinHeap(MinHeap *h) { h->size = 0; h->nextSeq = 1; }
static int heapLess(QueueItem a, QueueItem b) { return (a.priority != b.priority) ? (a.priority < b.priority) : (a.seq < b.seq); }
static int heapPush(MinHeap *h, QueueItem item) {
    if (h->size >= MAX_RECORDS) return 0;
    if (item.seq <= 0) item.seq = h->nextSeq++;
    int i = h->size++; h->items[i] = item;
    while (i > 0) {
        int p = (i - 1) / 2;
        if (heapLess(h->items[i], h->items[p])) { QueueItem t = h->items[i]; h->items[i] = h->items[p]; h->items[p] = t; i = p; }
        else break;
    }
    return 1;
}
static int heapPop(MinHeap *h, QueueItem *out) {
    if (h->size <= 0) return 0;
    if (out) *out = h->items[0];
    h->size--;
    if (h->size > 0) {
        h->items[0] = h->items[h->size]; int i = 0;
        while (1) {
            int l = 2*i+1, r = 2*i+2, s = i;
            if (l < h->size && heapLess(h->items[l], h->items[s])) s = l;
            if (r < h->size && heapLess(h->items[r], h->items[s])) s = r;
            if (s != i) { QueueItem t = h->items[i]; h->items[i] = h->items[s]; h->items[s] = t; i = s; } else break;
        }
    }
    return 1;
}

/* ===================== Trie (Hasta & Katalog) ===================== */

TrieNode* createTrieNode() { return (TrieNode*)calloc(1, sizeof(TrieNode)); }
static void trieAddId(TrieNode *node, int patientId) {
    for (IdNode *cur = node->ids; cur; cur = cur->next) if (cur->id == patientId) return;
    IdNode *n = (IdNode*)malloc(sizeof(IdNode)); if (!n) return;
    n->id = patientId; n->next = node->ids; node->ids = n; node->isEnd = 1;
}
static void trieInsertWord(TrieNode *root, const char *normWord, int patientId) {
    TrieNode *cur = root; int added = 0;
    for (int i = 0; normWord[i]; i++) {
        int idx = charToIdx(normWord[i]); if (idx < 0) continue;
        if (!cur->children[idx]) cur->children[idx] = createTrieNode();
        cur = cur->children[idx]; added = 1;
    }
    if (added) trieAddId(cur, patientId);
}
void trieInsert(TrieNode *root, const char *name, int patientId) {
    if (!root || !name) return;
    char norm[128]; normalizeTurkishAscii(name, norm, sizeof norm);
    trieInsertWord(root, norm, patientId);
    for (int i = 0; norm[i]; i++) if (norm[i] == ' ' && norm[i+1] && norm[i+1] != ' ') trieInsertWord(root, norm + i + 1, patientId);
}
static int seenContains(int *seen, int seenCount, int id) { for (int i = 0; i < seenCount; i++) if (seen[i] == id) return 1; return 0; }
static void collectTriePatients(TrieNode *node, int *first, int *off, int *seen, int *seenCount) {
    if (!node) return;
    if (node->isEnd) {
        for (IdNode *idCur = node->ids; idCur; idCur = idCur->next) {
            if (*seenCount < MAX_RECORDS && !seenContains(seen, *seenCount, idCur->id)) {
                Patient *p = searchAVL(patientRoot, idCur->id);
                if (p) {
                    seen[(*seenCount)++] = p->id;
                    if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
                    *first = 0;
                    *off = appendPatientJson(jsonBuffer, JSON_BUF_CAP, *off, p);
                }
            }
        }
    }
    for (int i = 0; i < ALPHABET_SIZE; i++) if (node->children[i]) collectTriePatients(node->children[i], first, off, seen, seenCount);
}
void rebuildTrieFromAVL(Patient *root) { if (!root) return; trieInsert(trieRoot, root->name, root->id); rebuildTrieFromAVL(root->left); rebuildTrieFromAVL(root->right); }
void freeTrie(TrieNode *node) {
    if (!node) return;
    for (int i = 0; i < ALPHABET_SIZE; i++) freeTrie(node->children[i]);
    IdNode *cur = node->ids; while (cur) { IdNode *nxt = cur->next; free(cur); cur = nxt; }
    free(node);
}
static int countTrieNodes(TrieNode *node) { if (!node) return 0; int c = 1; for (int i = 0; i < ALPHABET_SIZE; i++) c += countTrieNodes(node->children[i]); return c; }

static CatalogTrieNode* createCatalogTrieNode() { return (CatalogTrieNode*)calloc(1, sizeof(CatalogTrieNode)); }
static void freeCatalogTrie(CatalogTrieNode *node) {
    if (!node) return;
    for (int i = 0; i < ALPHABET_SIZE; i++) freeCatalogTrie(node->children[i]);
    CatEntry *e = node->entries; while (e) { CatEntry *nxt = e->next; free(e); e = nxt; }
    free(node);
}
static int countCatalogTrieNodes(CatalogTrieNode *node) { if (!node) return 0; int c = 1; for (int i = 0; i < ALPHABET_SIZE; i++) c += countCatalogTrieNodes(node->children[i]); return c; }
static void catalogAddEntry(CatalogTrieNode *node, int kind, int refId) {
    for (CatEntry *e = node->entries; e; e = e->next) if (e->kind == kind && e->refId == refId) return;
    CatEntry *ne = (CatEntry*)malloc(sizeof(CatEntry)); if (!ne) return;
    ne->kind = kind; ne->refId = refId; ne->next = node->entries; node->entries = ne;
}
static void catalogInsertWord(CatalogTrieNode *root, const char *normStr, int kind, int refId) {
    CatalogTrieNode *cur = root; int ok = 0;
    for (int i = 0; normStr[i]; i++) {
        int idx = charToIdx(normStr[i]); if (idx < 0) continue;
        if (!cur->children[idx]) cur->children[idx] = createCatalogTrieNode();
        cur = cur->children[idx]; ok = 1;
    }
    if (ok) catalogAddEntry(cur, kind, refId);
}
static void catalogInsertAllWords(CatalogTrieNode *root, const char *text, int kind, int refId) {
    if (!root || !text) return;
    char norm[160]; normalizeTurkishAscii(text, norm, sizeof norm);
    int s = 0; while (norm[s] == ' ') s++;
    if (norm[s]) catalogInsertWord(root, norm + s, kind, refId);
    for (int i = s; norm[i]; i++) if (norm[i] == ' ' && norm[i+1] && norm[i+1] != ' ') catalogInsertWord(root, norm + i + 1, kind, refId);
}
static void rebuildCatalogTrie() {
    if (catalogTrieRoot) freeCatalogTrie(catalogTrieRoot);
    catalogTrieRoot = createCatalogTrieNode();
    for (int i = 0; i < clinicCount; i++) {
        if (clinicUnits[i].active) catalogInsertAllWords(catalogTrieRoot, clinicUnits[i].name, 1, i);
    }
    for (int i = 0; i < doctorCount; i++) {
        catalogInsertAllWords(catalogTrieRoot, doctors[i].name, 2, doctors[i].docId);
        const char *cn = clinicNameById(doctors[i].clinicIndex);
        if (cn[0]) catalogInsertAllWords(catalogTrieRoot, cn, 2, doctors[i].docId);
    }
}
static void collectCatalogTrie(CatalogTrieNode *node, int *first, int *off, int *seenKeys, int *seenCount, int limit) {
    if (!node || *seenCount >= limit) return;
    for (CatEntry *e = node->entries; e && *seenCount < limit; e = e->next) {
        int key = e->kind * 1000000 + e->refId;
        if (seenContains(seenKeys, *seenCount, key)) continue;
        seenKeys[(*seenCount)++] = key;
        if (e->kind == 1 && e->refId >= 0 && e->refId < clinicCount && clinicUnits[e->refId].active) {
            if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ","); *first = 0;
            *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "{\"type\":\"clinic\",\"clinicIndex\":"); *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, e->refId);
            *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"label\":\""); *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, clinicUnits[e->refId].name);
            *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\"}");
        } else if (e->kind == 2) {
            int di = findDoctorIndexById(e->refId);
            if (di >= 0) {
                if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ","); *first = 0;
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "{\"type\":\"doctor\",\"docId\":"); *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].docId);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"clinicIndex\":"); *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].clinicIndex);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"clinic\":\""); *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, clinicNameById(doctors[di].clinicIndex));
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\",\"label\":\""); *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].name);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\",\"seniority\":"); *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].seniority);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "}");
            }
        }
    }
    for (int i = 0; i < ALPHABET_SIZE && *seenCount < limit; i++) if (node->children[i]) collectCatalogTrie(node->children[i], first, off, seenKeys, seenCount, limit);
}

/* ===================== MergeSort & Binary Search (Randevular) ===================== */

void merge(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    for (int i = 0; i < n1; i++) mergeL[i] = arr[l + i];
    for (int j = 0; j < n2; j++) mergeR[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) arr[k++] = (mergeL[i].appId <= mergeR[j].appId) ? mergeL[i++] : mergeR[j++];
    while (i < n1) arr[k++] = mergeL[i++]; while (j < n2) arr[k++] = mergeR[j++];
}
void mergeSortAppointments(Appointment arr[], int l, int r) { if (l < r) { int m = l + (r - l) / 2; mergeSortAppointments(arr, l, m); mergeSortAppointments(arr, m + 1, r); merge(arr, l, m, r); } }

int compareSlotKey(Appointment a, const char *clinic, const char *date, int timeSlot) { int c = strcmp(a.clinic, clinic); if (c) return c; int d = strcmp(a.date, date); return d ? d : (a.timeSlot - timeSlot); }
void mergeSlot(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    for (int i = 0; i < n1; i++) mergeL[i] = arr[l + i];
    for (int j = 0; j < n2; j++) mergeR[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) arr[k++] = (compareSlotKey(mergeL[i], mergeR[j].clinic, mergeR[j].date, mergeR[j].timeSlot) <= 0) ? mergeL[i++] : mergeR[j++];
    while (i < n1) arr[k++] = mergeL[i++]; while (j < n2) arr[k++] = mergeR[j++];
}
void mergeSortBySlot(Appointment arr[], int l, int r) { if (l < r) { int m = l + (r - l) / 2; mergeSortBySlot(arr, l, m); mergeSortBySlot(arr, m + 1, r); mergeSlot(arr, l, m, r); } }
int binarySearchSlot(Appointment arr[], int l, int r, const char *clinic, const char *date, int timeSlot) {
    while (l <= r) { int m = l + (r - l) / 2, cmp = compareSlotKey(arr[m], clinic, date, timeSlot); if (!cmp) return m; if (cmp < 0) l = m + 1; else r = m - 1; }
    return -1;
}

static int compareDoctorSlotKey(Appointment a, const char *doctor, const char *date, int timeSlot) { int d1 = strcmp(a.doctor, doctor); if (d1) return d1; int d2 = strcmp(a.date, date); return d2 ? d2 : (a.timeSlot - timeSlot); }
static void mergeDoctorSlot(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    for (int i = 0; i < n1; i++) mergeL[i] = arr[l + i];
    for (int j = 0; j < n2; j++) mergeR[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) arr[k++] = (compareDoctorSlotKey(mergeL[i], mergeR[j].doctor, mergeR[j].date, mergeR[j].timeSlot) <= 0) ? mergeL[i++] : mergeR[j++];
    while (i < n1) arr[k++] = mergeL[i++]; while (j < n2) arr[k++] = mergeR[j++];
}
static void mergeSortByDoctorSlot(Appointment arr[], int l, int r) { if (l < r) { int m = l + (r - l) / 2; mergeSortByDoctorSlot(arr, l, m); mergeSortByDoctorSlot(arr, m + 1, r); mergeDoctorSlot(arr, l, m, r); } }
static int binarySearchDoctorSlot(Appointment arr[], int l, int r, const char *doctor, const char *date, int timeSlot) {
    while (l <= r) { int m = l + (r - l) / 2, cmp = compareDoctorSlotKey(arr[m], doctor, date, timeSlot); if (!cmp) return m; if (cmp < 0) l = m + 1; else r = m - 1; }
    return -1;
}

int removeAppointmentById(int targetId, Appointment *removedOut) {
    for (int i = 0; i < appCount; i++) {
        if (appointments[i].appId == targetId) {
            if (removedOut) *removedOut = appointments[i];
            for (int j = i; j < appCount - 1; j++) appointments[j] = appointments[j + 1];
            appCount--; return 1;
        }
    }
    return 0;
}

static int removeOnlineById(int targetId, OnlineApp *removedOut) {
    for (int i = 0; i < onlineCount; i++) {
        if (onlineApps[i].appId == targetId) {
            if (removedOut) *removedOut = onlineApps[i];
            for (int j = i; j < onlineCount - 1; j++) onlineApps[j] = onlineApps[j + 1];
            onlineCount--; return 1;
        }
    }
    return 0;
}

/* ===================== SHA-256 / HMAC-SHA256 / PBKDF2 ===================== */

typedef struct { uint32_t state[8]; uint64_t bitlen; uint8_t data[64]; size_t datalen; } SHA256_CTX;
static const uint32_t SHA256_K[64] = {
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
};
#define ROTR32(x,n) (((x)>>(n))|((x)<<(32-(n))))

static void sha256_transform(SHA256_CTX *ctx, const uint8_t data[]) {
    uint32_t m[64], a,b,c,d,e,f,g,h,t1,t2;
    for (int i = 0; i < 16; i++) m[i] = ((uint32_t)data[i*4]<<24)|((uint32_t)data[i*4+1]<<16)|((uint32_t)data[i*4+2]<<8)|((uint32_t)data[i*4+3]);
    for (int i = 16; i < 64; i++) { uint32_t s0 = ROTR32(m[i-15],7)^ROTR32(m[i-15],18)^(m[i-15]>>3); uint32_t s1 = ROTR32(m[i-2],17)^ROTR32(m[i-2],19)^(m[i-2]>>10); m[i] = m[i-16]+s0+m[i-7]+s1; }
    a=ctx->state[0]; b=ctx->state[1]; c=ctx->state[2]; d=ctx->state[3]; e=ctx->state[4]; f=ctx->state[5]; g=ctx->state[6]; h=ctx->state[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1=ROTR32(e,6)^ROTR32(e,11)^ROTR32(e,25), ch=(e&f)^((~e)&g), t1=h+S1+ch+SHA256_K[i]+m[i];
        uint32_t S0=ROTR32(a,2)^ROTR32(a,13)^ROTR32(a,22), maj=(a&b)^(a&c)^(b&c), t2=S0+maj;
        h=g; g=f; f=e; e=d+t1; d=c; c=b; b=a; a=t1+t2;
    }
    ctx->state[0]+=a; ctx->state[1]+=b; ctx->state[2]+=c; ctx->state[3]+=d; ctx->state[4]+=e; ctx->state[5]+=f; ctx->state[6]+=g; ctx->state[7]+=h;
}
static void sha256_init(SHA256_CTX *ctx) { ctx->datalen=0; ctx->bitlen=0; ctx->state[0]=0x6a09e667; ctx->state[1]=0xbb67ae85; ctx->state[2]=0x3c6ef372; ctx->state[3]=0xa54ff53a; ctx->state[4]=0x510e527f; ctx->state[5]=0x9b05688c; ctx->state[6]=0x1f83d9ab; ctx->state[7]=0x5be0cd19; }
static void sha256_update(SHA256_CTX *ctx, const uint8_t *data, size_t len) { for (size_t i=0;i<len;i++){ ctx->data[ctx->datalen++]=data[i]; if(ctx->datalen==64){ sha256_transform(ctx,ctx->data); ctx->bitlen+=512; ctx->datalen=0; } } }
static void sha256_final(SHA256_CTX *ctx, uint8_t hash[32]) {
    size_t i=ctx->datalen; if(i<56){ ctx->data[i++]=0x80; while(i<56)ctx->data[i++]=0; } else { ctx->data[i++]=0x80; while(i<64)ctx->data[i++]=0; sha256_transform(ctx,ctx->data); memset(ctx->data,0,56); }
    ctx->bitlen += (uint64_t)ctx->datalen*8; for(int j=0;j<8;j++) ctx->data[63-j]=(uint8_t)((ctx->bitlen>>(8*j))&0xff);
    sha256_transform(ctx,ctx->data); for(int j=0;j<8;j++){ hash[j*4]=(ctx->state[j]>>24)&0xff; hash[j*4+1]=(ctx->state[j]>>16)&0xff; hash[j*4+2]=(ctx->state[j]>>8)&0xff; hash[j*4+3]=ctx->state[j]&0xff; }
}
static void hmac_setup(SHA256_CTX *in, SHA256_CTX *out, const uint8_t *key, size_t keylen) {
    uint8_t k[64]={0}, pad[64]; if(keylen>64){ SHA256_CTX t; sha256_init(&t); sha256_update(&t,key,keylen); sha256_final(&t,k); } else memcpy(k,key,keylen);
    sha256_init(in); for(int i=0;i<64;i++)pad[i]=k[i]^0x36; sha256_update(in,pad,64);
    sha256_init(out); for(int i=0;i<64;i++)pad[i]=k[i]^0x5c; sha256_update(out,pad,64);
}
static void hmac_run(SHA256_CTX *bi, SHA256_CTX *bo, const uint8_t *msg, size_t len, uint8_t out[32]) {
    SHA256_CTX ic=*bi, oc=*bo; uint8_t ih[32]; sha256_update(&ic,msg,len); sha256_final(&ic,ih); sha256_update(&oc,ih,32); sha256_final(&oc,out);
}
static void pbkdf2_sha256(const uint8_t *pass, size_t pl, const uint8_t *salt, size_t sl, int iter, uint8_t out[32]) {
    SHA256_CTX bi, bo; hmac_setup(&bi,&bo,pass,pl);
    uint8_t msg[80], u[32], t[32]; memcpy(msg,salt,sl); msg[sl]=0;msg[sl+1]=0;msg[sl+2]=0;msg[sl+3]=1;
    hmac_run(&bi,&bo,msg,sl+4,u); memcpy(t,u,32);
    for(int i=1;i<iter;i++){ hmac_run(&bi,&bo,u,32,u); for(int j=0;j<32;j++)t[j]^=u[j]; }
    memcpy(out,t,32);
}
static int hexVal(char c){ if(c>='0'&&c<='9')return c-'0'; if(c>='a'&&c<='f')return c-'a'+10; if(c>='A'&&c<='F')return c-'A'+10; return -1; }
static int hexToBytes(const char *hex, uint8_t *out, int maxLen){ if(!hex)return 0; size_t L=strlen(hex); if(!L||(L%2))return 0; int n=0; for(size_t i=0;i<L;i+=2){int h=hexVal(hex[i]),l=hexVal(hex[i+1]); if(h<0||l<0||n>=maxLen)return 0; out[n++]=(uint8_t)((h<<4)|l);} return n; }
static void bytesToHex(const uint8_t *in, int len, char *out){ const char *H="0123456789abcdef"; for(int i=0;i<len;i++){out[i*2]=H[in[i]>>4];out[i*2+1]=H[in[i]&15];} out[len*2]='\0'; }
static int verifySecret(const char *pass, const char *saltHex, const char *hashHex){ uint8_t s[32]; int sl=hexToBytes(saltHex,s,32); if(sl<=0)return 0; uint8_t o[32]; pbkdf2_sha256((const uint8_t*)(pass?pass:""),strlen(pass?pass:""),s,(size_t)sl,PBKDF2_ITER,o); char h[65]; bytesToHex(o,32,h); return strcmp(h,hashHex?hashHex:"")==0; }
static char hashOut[65];
EMSCRIPTEN_KEEPALIVE const char* wasm_hash_password(const char* pass, const char* saltHex){ uint8_t s[32]; int sl=hexToBytes(saltHex,s,32); if(sl<=0){strcpy(hashOut,"");return hashOut;} uint8_t o[32]; pbkdf2_sha256((const uint8_t*)(pass?pass:""),strlen(pass?pass:""),s,(size_t)sl,PBKDF2_ITER,o); bytesToHex(o,32,hashOut); return hashOut; }

/* ===================== Iliski & Yetki Kontrol Yardimcilari ===================== */

static int hhmmToInt(const char *t){ int v=0; if(!t)return 0; for(int i=0;t[i];i++)if(t[i]>='0'&&t[i]<='9')v=v*10+(t[i]-'0'); return v; }
static void isoToTr(const char *iso, char *out){ if(!iso||strlen(iso)<10){strcpy(out,"");return;} snprintf(out,16,"%c%c/%c%c/%c%c%c%c",iso[8],iso[9],iso[5],iso[6],iso[0],iso[1],iso[2],iso[3]); }
static void trToIso(const char *tr, char *out){ if(!tr||strlen(tr)<10){strcpy(out,"");return;} snprintf(out,12,"%c%c%c%c-%c%c-%c%c",tr[6],tr[7],tr[8],tr[9],tr[3],tr[4],tr[0],tr[1]); }

static int isEmailTakenByOther(const char *email, const char *selfRole, int selfId) {
    if (!email || !email[0]) return 1;
    if (adminAcc.exists && strcmp(selfRole, "admin") != 0 && strEqCI(adminAcc.email, email)) return 1;
    for (int i = 0; i < docAuthCount; i++) {
        if (strcmp(selfRole, "doctor") == 0 && docAuths[i].docId == selfId) continue;
        if (strEqCI(docAuths[i].email, email)) return 1;
    }
    for (int i = 0; i < accountCount; i++) {
        if (strcmp(selfRole, "user") == 0 && accounts[i].patientId == selfId) continue;
        if (strEqCI(accounts[i].email, email)) return 1;
    }
    return 0;
}

static int isPatientAssignedToDoctor(int patientId, int docId) {
    if (patientId <= 0 || docId <= 0) return 0;
    const char *dName = doctorNameById(docId);
    for (int i = 0; i < appCount; i++) {
        if (appointments[i].patientId == patientId &&
            (appointments[i].doctorId == docId || (dName[0] && strcmp(appointments[i].doctor, dName) == 0))) return 1;
    }
    for (int i = 0; i < onlineCount; i++) {
        if (onlineApps[i].patientId == patientId &&
            (onlineApps[i].doctorId == docId || (dName[0] && strcmp(onlineApps[i].doctor, dName) == 0))) return 1;
    }
    for (int i = 0; i < examCount; i++) if (exams[i].patientId == patientId && exams[i].doctorId == docId) return 1;
    for (int i = 0; i < prescCount; i++) if (prescs[i].patientId == patientId && prescs[i].doctorId == docId) return 1;
    for (int i = 0; i < labTestCount; i++) if (labTests[i].patientId == patientId && labTests[i].doctorId == docId) return 1;
    return 0;
}

static int ensurePatientForUser(const char *name, const char *email, int preferredId) {
    Patient *p = (preferredId > 0) ? searchAVL(patientRoot, preferredId) : NULL;
    if (!p && email && email[0]) p = searchAVLByEmail(patientRoot, email);
    if (p) {
        if (email && email[0] && !p->email[0]) safeCopy(p->email, sizeof p->email, email);
        if (name && name[0] && !p->name[0]) safeCopy(p->name, sizeof p->name, name);
        return p->id;
    }
    int pid = (preferredId > 0) ? preferredId : nextPatientSeq++;
    patientRoot = insertAVL(patientRoot, pid, name ? name : "Hasta", 30);
    p = searchAVL(patientRoot, pid);
    if (p && email && email[0]) safeCopy(p->email, sizeof p->email, email);
    if (!trieRoot) trieRoot = createTrieNode();
    trieInsert(trieRoot, name ? name : "Hasta", pid);
    return pid;
}

static void resolveSessionBindings() {
    sesDocId = 0; sesPatientId = 0; sesClinicId = -1;
    if (!sesActive) return;
    if (strcmp(sesRole, "doctor") == 0) {
        for (int i = 0; i < docAuthCount; i++) {
            if (strEqCI(docAuths[i].email, sesEmail)) { sesDocId = docAuths[i].docId; break; }
        }
        if (sesDocId <= 0 && sesDoc[0]) sesDocId = findDoctorIdByName(sesDoc);
        int di = findDoctorIndexById(sesDocId);
        if (di >= 0) {
            sesClinicId = doctors[di].clinicIndex;
            safeCopy(sesDoc, sizeof sesDoc, doctors[di].name);
        }
    } else if (strcmp(sesRole, "user") == 0) {
        for (int i = 0; i < accountCount; i++) {
            if (strEqCI(accounts[i].email, sesEmail)) {
                if (accounts[i].patientId <= 0) accounts[i].patientId = ensurePatientForUser(accounts[i].name, accounts[i].email, 0);
                sesPatientId = accounts[i].patientId;
                break;
            }
        }
        if (sesPatientId <= 0 && sesEmail[0]) {
            sesPatientId = ensurePatientForUser(sesName[0] ? sesName : "Hasta", sesEmail, 0);
        }
    } else if (strcmp(sesRole, "admin") == 0) {
        if (!sesName[0]) safeCopy(sesName, sizeof sesName, adminAcc.name[0] ? adminAcc.name : "Sistem Yöneticisi");
    }
}

/* ===================== Slot Kilidi & Online Randevular ===================== */

static int isOnlineSlotBooked(const char *doctor, const char *dateISO, int timeSlot) {
    if (!doctor || !dateISO || !dateISO[0]) return 0;
    for (int i = 0; i < onlineCount; i++) {
        if (strcmp(onlineApps[i].status, "İptal") == 0) continue;
        if (strcmp(onlineApps[i].doctor, doctor) == 0 &&
            strcmp(onlineApps[i].dateISO, dateISO) == 0 &&
            hhmmToInt(onlineApps[i].time) == timeSlot) return 1;
    }
    return 0;
}

static int slotBookedInternal(const char *doctor, const char *dateISO, const char *timeStr) {
    if (!doctor || !dateISO || !timeStr) return 0;
    char tr[16]; isoToTr(dateISO, tr);
    int ts = hhmmToInt(timeStr);
    if (appCount > 0) {
        static Appointment tmpDoc[MAX_RECORDS];
        int activeCnt = 0;
        for (int i = 0; i < appCount; i++) {
            if (strcmp(appointments[i].status, "İptal") != 0) tmpDoc[activeCnt++] = appointments[i];
        }
        if (activeCnt > 0) {
            mergeSortByDoctorSlot(tmpDoc, 0, activeCnt - 1);
            if (binarySearchDoctorSlot(tmpDoc, 0, activeCnt - 1, doctor, tr, ts) != -1) return 1;
        }
    }
    return isOnlineSlotBooked(doctor, dateISO, ts);
}

EMSCRIPTEN_KEEPALIVE
int wasm_is_slot_booked(const char *doctor, const char *dateISO, const char *time) {
    return slotBookedInternal(doctor, dateISO, time);
}

static int addOnlineCore(int appId, int patientId, int doctorId, int clinicId, const char* clinic, const char* doctor, const char* dateISO, const char* day, const char* time, const char* patientName, const char* tc, const char* status, int recordHistory) {
    if (onlineCount >= MAX_RECORDS) return -2;
    if (recordHistory && slotBookedInternal(doctor, dateISO, time)) return -3;
    int pid = patientId;
    if (pid <= 0 && isRoleUser()) pid = sesPatientId;
    if (pid <= 0 && tc && tc[0]) {
        Patient *byTc = searchAVLByTc(patientRoot, tc);
        if (byTc) pid = byTc->id;
    }
    if (pid <= 0) pid = nextPatientSeq++;
    if (!searchAVL(patientRoot, pid)) {
        patientRoot = insertAVL(patientRoot, pid, patientName ? patientName : "Hasta", 30);
        if (!trieRoot) trieRoot = createTrieNode();
        trieInsert(trieRoot, patientName ? patientName : "Hasta", pid);
    }
    Patient *p = searchAVL(patientRoot, pid);
    if (p && tc && tc[0] && !p->tc[0]) safeCopy(p->tc, sizeof p->tc, tc);

    int aid = appId > 0 ? appId : nextAppSeq++;
    if (aid >= nextAppSeq) nextAppSeq = aid + 1;
    for (int i = 0; i < onlineCount; i++) if (onlineApps[i].appId == aid) return -4;

    OnlineApp *a = &onlineApps[onlineCount++];
    memset(a, 0, sizeof *a);
    a->appId = aid;
    a->patientId = pid;
    a->doctorId = doctorId > 0 ? doctorId : findDoctorIdByName(doctor);
    a->clinicId = (clinicId >= 0 && clinicId < clinicCount && clinicUnits[clinicId].active) ? clinicId : findClinicIdByName(clinic);
    safeCopy(a->clinic, sizeof a->clinic, clinic);
    safeCopy(a->doctor, sizeof a->doctor, doctor);
    safeCopy(a->dateISO, sizeof a->dateISO, dateISO);
    safeCopy(a->day, sizeof a->day, day);
    safeCopy(a->time, sizeof a->time, time);
    safeCopy(a->patientName, sizeof a->patientName, patientName);
    safeCopy(a->tc, sizeof a->tc, tc);
    safeCopy(a->status, sizeof a->status, (status && status[0]) ? status : "Onaylandı");

    if (recordHistory) {
        Action act;
        memset(&act, 0, sizeof act);
        safeCopy(act.type, sizeof act.type, "ADD_ONLINE");
        act.oapp = *a;
        push(&undoStack, act);
        initStack(&redoStack);
        historyDirty = 0;
    }
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_online_appointment_full(int appId, int patientId, int doctorId, int clinicId, const char* clinic, const char* doctor, const char* dateISO, const char* day, const char* time, const char* patientName, const char* tc, const char* status) {
    return addOnlineCore(appId, patientId, doctorId, clinicId, clinic, doctor, dateISO, day, time, patientName, tc, status, 0);
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_online_appointment(int appId, const char* clinic, const char* doctor, const char* dateISO, const char* day, const char* time, const char* patientName, const char* tc) {
    if (isRoleDoctor()) return -5;
    return addOnlineCore(appId, isRoleUser() ? sesPatientId : 0, 0, -1, clinic, doctor, dateISO, day, time, patientName, tc, "Onaylandı", 1);
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_online_appointment(int appId) {
    for (int i = 0; i < onlineCount; i++) {
        if (onlineApps[i].appId == appId) {
            if (isRoleUser() && onlineApps[i].patientId != sesPatientId) return -1;
            if (isRoleDoctor() && onlineApps[i].doctorId != sesDocId) return -1;
            OnlineApp removed;
            if (removeOnlineById(appId, &removed)) {
                Action act;
                memset(&act, 0, sizeof act);
                safeCopy(act.type, sizeof act.type, "DEL_ONLINE");
                act.oapp = removed;
                push(&undoStack, act);
                initStack(&redoStack);
                historyDirty = 0;
                return 1;
            }
        }
    }
    return 0;
}

static int appendOnlineJson(char *dst, int cap, int off, OnlineApp *a) {
    off = japp(dst, cap, off, "{\"appId\":"); off = jappInt(dst, cap, off, a->appId);
    off = japp(dst, cap, off, ",\"patientId\":"); off = jappInt(dst, cap, off, a->patientId);
    off = japp(dst, cap, off, ",\"doctorId\":"); off = jappInt(dst, cap, off, a->doctorId);
    off = japp(dst, cap, off, ",\"clinicId\":"); off = jappInt(dst, cap, off, a->clinicId);
    off = japp(dst, cap, off, ",\"clinic\":\""); off = jappEsc(dst, cap, off, a->clinic);
    off = japp(dst, cap, off, "\",\"doctor\":\""); off = jappEsc(dst, cap, off, a->doctor);
    off = japp(dst, cap, off, "\",\"dateISO\":\""); off = jappEsc(dst, cap, off, a->dateISO);
    off = japp(dst, cap, off, "\",\"day\":\""); off = jappEsc(dst, cap, off, a->day);
    off = japp(dst, cap, off, "\",\"time\":\""); off = jappEsc(dst, cap, off, a->time);
    off = japp(dst, cap, off, "\",\"patientName\":\""); off = jappEsc(dst, cap, off, a->patientName);
    off = japp(dst, cap, off, "\",\"tc\":\""); off = jappEsc(dst, cap, off, a->tc);
    off = japp(dst, cap, off, "\",\"status\":\""); off = jappEsc(dst, cap, off, a->status);
    off = japp(dst, cap, off, "\"}");
    return off;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_online_appointments() {
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < onlineCount; i++) {
        if (isRoleUser() && onlineApps[i].patientId != sesPatientId) continue;
        if (isRoleDoctor() && onlineApps[i].doctorId != sesDocId) continue;
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = appendOnlineJson(jsonBuffer, JSON_BUF_CAP, off, &onlineApps[i]);
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== 1. Tibbi Birim CRUD ===================== */

static void seedDefaultClinics() {
    clinicCount = 21;
    for (int i = 0; i < 21; i++) {
        clinicUnits[i].clinicId = i;
        safeCopy(clinicUnits[i].name, sizeof clinicUnits[i].name, DEFAULT_CLINIC_NAMES[i]);
        snprintf(clinicUnits[i].desc, sizeof clinicUnits[i].desc, "%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.", DEFAULT_CLINIC_NAMES[i]);
        clinicUnits[i].active = 1;
    }
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_clinic(int clinicId, const char *name, const char *desc, int active) {
    if (clinicId < 0 || clinicId >= MAX_CLINICS_CAP || !name || !name[0]) return 0;
    clinicUnits[clinicId].clinicId = clinicId;
    safeCopy(clinicUnits[clinicId].name, sizeof clinicUnits[clinicId].name, name);
    if (desc && desc[0]) safeCopy(clinicUnits[clinicId].desc, sizeof clinicUnits[clinicId].desc, desc);
    else snprintf(clinicUnits[clinicId].desc, sizeof clinicUnits[clinicId].desc, "%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.", name);
    clinicUnits[clinicId].active = active ? 1 : 0;
    if (clinicId >= clinicCount) clinicCount = clinicId + 1;
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_clinic(const char *name, const char *desc) {
    if (!isRoleAdmin()) return -1;
    if (!name || !name[0]) return -2;
    if (clinicCount >= MAX_CLINICS_CAP) return -3;
    for (int i = 0; i < clinicCount; i++) if (clinicUnits[i].active && strEqCI(clinicUnits[i].name, name)) return -4;
    int id = clinicCount++;
    clinicUnits[id].clinicId = id;
    safeCopy(clinicUnits[id].name, sizeof clinicUnits[id].name, name);
    if (desc && desc[0]) safeCopy(clinicUnits[id].desc, sizeof clinicUnits[id].desc, desc);
    else snprintf(clinicUnits[id].desc, sizeof clinicUnits[id].desc, "%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.", name);
    clinicUnits[id].active = 1;
    rebuildCatalogTrie();
    return id;
}

EMSCRIPTEN_KEEPALIVE
int wasm_update_clinic(int clinicId, const char *name, const char *desc) {
    if (!isRoleAdmin()) return -1;
    if (clinicId < 0 || clinicId >= clinicCount || !clinicUnits[clinicId].active || !name || !name[0]) return 0;
    safeCopy(clinicUnits[clinicId].name, sizeof clinicUnits[clinicId].name, name);
    if (desc && desc[0]) safeCopy(clinicUnits[clinicId].desc, sizeof clinicUnits[clinicId].desc, desc);
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_clinic(int clinicId) {
    if (!isRoleAdmin()) return -1;
    if (clinicId < 0 || clinicId >= clinicCount || !clinicUnits[clinicId].active) return 0;
    for (int i = 0; i < doctorCount; i++) if (doctors[i].clinicIndex == clinicId) return -2;
    clinicUnits[clinicId].active = 0;
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinics() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < clinicCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicUnits[i].active ? clinicUnits[i].name : "");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinics_full() {
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < clinicCount; i++) {
        if (!clinicUnits[i].active) continue;
        int dCnt = 0;
        for (int k = 0; k < doctorCount; k++) if (doctors[k].clinicIndex == i) dCnt++;
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"id\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, clinicUnits[i].clinicId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicUnits[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"desc\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicUnits[i].desc);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"doctorCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, dCnt);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== 2. Doktor CRUD & Kimlik Dogrulama ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_set_doctor_auth(int docId, const char* email, const char* saltHex, const char* hashHex) {
    if (!email || !email[0] || !saltHex || !saltHex[0] || !hashHex || !hashHex[0]) return 0;
    for (int i = 0; i < docAuthCount; i++) {
        if (docAuths[i].docId == docId) {
            safeCopy(docAuths[i].email, sizeof docAuths[i].email, email);
            safeCopy(docAuths[i].salt, sizeof docAuths[i].salt, saltHex);
            safeCopy(docAuths[i].hash, sizeof docAuths[i].hash, hashHex);
            return 1;
        }
    }
    if (docAuthCount >= MAX_DOC_AUTH) return 0;
    DocAuth *d = &docAuths[docAuthCount++];
    d->docId = docId;
    safeCopy(d->email, sizeof d->email, email);
    safeCopy(d->salt, sizeof d->salt, saltHex);
    safeCopy(d->hash, sizeof d->hash, hashHex);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_set_doctor_phone(int docId, const char *phone) {
    int idx = findDoctorIndexById(docId);
    if (idx < 0) return 0;
    safeCopy(doctors[idx].phone, sizeof doctors[idx].phone, phone ? phone : "");
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_doctor(int docId, const char* name, int clinicIndex, int seniority, const char* email, const char* saltHex, const char* hashHex) {
    for (int i = 0; i < doctorCount; i++) if (doctors[i].docId == docId) return 0;
    if (doctorCount >= MAX_DOCTORS) return -2;
    if (clinicIndex < 0 || clinicIndex >= clinicCount || !clinicUnits[clinicIndex].active) clinicIndex = 0;
    Doctor *d = &doctors[doctorCount++];
    memset(d, 0, sizeof *d);
    d->docId = docId;
    d->clinicIndex = clinicIndex;
    safeCopy(d->name, sizeof d->name, name);
    d->seniority = seniority > 0 ? seniority : 5;
    if (email && email[0]) wasm_set_doctor_auth(docId, email, saltHex ? saltHex : "", hashHex ? hashHex : "");
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_update_doctor(int docId, const char* name, int clinicIndex, int seniority, const char* email) {
    if (!isRoleAdmin()) return -1;
    int idx = findDoctorIndexById(docId);
    if (idx < 0) return 0;
    if (name && name[0]) safeCopy(doctors[idx].name, sizeof doctors[idx].name, name);
    if (clinicIndex >= 0 && clinicIndex < clinicCount && clinicUnits[clinicIndex].active) doctors[idx].clinicIndex = clinicIndex;
    if (seniority > 0) doctors[idx].seniority = seniority;
    if (email && email[0]) {
        for (int i = 0; i < docAuthCount; i++) {
            if (docAuths[i].docId == docId) { safeCopy(docAuths[i].email, sizeof docAuths[i].email, email); break; }
        }
    }
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_assign_doctor_clinic(int docId, int clinicIndex) {
    if (!isRoleAdmin()) return -1;
    int idx = findDoctorIndexById(docId);
    if (idx < 0 || clinicIndex < 0 || clinicIndex >= clinicCount || !clinicUnits[clinicIndex].active) return 0;
    doctors[idx].clinicIndex = clinicIndex;
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_remove_doctor(int docId) {
    if (isSessionValid() && !isRoleAdmin()) return -1;
    int idx = findDoctorIndexById(docId);
    if (idx < 0) return 0;
    for (int j = idx; j < doctorCount - 1; j++) doctors[j] = doctors[j + 1];
    doctorCount--;
    for (int i = 0; i < docAuthCount; i++) {
        if (docAuths[i].docId == docId) {
            for (int j = i; j < docAuthCount - 1; j++) docAuths[j] = docAuths[j + 1];
            docAuthCount--; break;
        }
    }
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_doctor(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!email || !email[0]) return jsonBuffer;
    if (adminAcc.exists && strEqCI(adminAcc.email, email)) return jsonBuffer;
    for (int i = 0; i < accountCount; i++) if (strEqCI(accounts[i].email, email)) return jsonBuffer;
    for (int i = 0; i < docAuthCount; i++) {
        if (strEqCI(docAuths[i].email, email)) {
            if (!verifySecret(pass, docAuths[i].salt, docAuths[i].hash)) return jsonBuffer;
            int di = findDoctorIndexById(docAuths[i].docId);
            if (di < 0) return jsonBuffer;
            Doctor *doc = &doctors[di];
            int off = 0;
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"doctor\",\"docId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doc->docId);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doc->name);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, docAuths[i].email);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinicIndex\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doc->clinicIndex);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicNameById(doc->clinicIndex));
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doc->seniority);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
            return jsonBuffer;
        }
    }
    return jsonBuffer;
}

/* ===================== Yonetici ve Hasta Hesaplari ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_set_admin(const char* email, const char* saltHex, const char* hashHex) {
    if (!email || !email[0] || !saltHex || !saltHex[0] || !hashHex || !hashHex[0]) return 0;
    adminAcc.exists = 1;
    safeCopy(adminAcc.email, sizeof adminAcc.email, email);
    safeCopy(adminAcc.salt, sizeof adminAcc.salt, saltHex);
    safeCopy(adminAcc.hash, sizeof adminAcc.hash, hashHex);
    if (!adminAcc.name[0]) safeCopy(adminAcc.name, sizeof adminAcc.name, "Sistem Yöneticisi");
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_set_admin_profile(const char *name, const char *phone) {
    if (name && name[0]) safeCopy(adminAcc.name, sizeof adminAcc.name, name);
    if (phone) safeCopy(adminAcc.phone, sizeof adminAcc.phone, phone);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_admin(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!adminAcc.exists || !strEqCI(adminAcc.email, email) || !verifySecret(pass, adminAcc.salt, adminAcc.hash)) return jsonBuffer;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"admin\",\"name\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.name[0] ? adminAcc.name : "Sistem Yöneticisi");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.email);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_user(const char* name, const char* email, const char* saltHex, const char* hashHex) {
    if (!email || !email[0] || !saltHex || !saltHex[0] || !hashHex || !hashHex[0]) return 0;
    for (int i = 0; i < accountCount; i++) if (strEqCI(accounts[i].email, email)) return 0;
    if (accountCount >= MAX_RECORDS) return 0;
    UserAccount *u = &accounts[accountCount++];
    safeCopy(u->name, sizeof u->name, name);
    safeCopy(u->email, sizeof u->email, email);
    safeCopy(u->salt, sizeof u->salt, saltHex);
    safeCopy(u->hash, sizeof u->hash, hashHex);
    u->patientId = ensurePatientForUser(u->name, u->email, 0);
    return u->patientId;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_user(const char* name, const char* email, const char* pass, const char* saltHex) {
    if (!email || !email[0] || !saltHex) return -1;
    if (adminAcc.exists && strEqCI(adminAcc.email, email)) return 0;
    for (int i = 0; i < docAuthCount; i++) if (strEqCI(docAuths[i].email, email)) return 0;
    for (int i = 0; i < accountCount; i++) if (strEqCI(accounts[i].email, email)) return 0;
    if (accountCount >= MAX_RECORDS) return -2;
    uint8_t salt[32]; int slen = hexToBytes(saltHex, salt, 32); if (slen <= 0) return -1;
    uint8_t out[32]; pbkdf2_sha256((const uint8_t*)(pass ? pass : ""), strlen(pass ? pass : ""), salt, (size_t)slen, PBKDF2_ITER, out);
    UserAccount *u = &accounts[accountCount++];
    safeCopy(u->name, sizeof u->name, name);
    safeCopy(u->email, sizeof u->email, email);
    safeCopy(u->salt, sizeof u->salt, saltHex);
    bytesToHex(out, 32, u->hash);
    u->patientId = ensurePatientForUser(u->name, u->email, 0);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_user(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!email || !email[0]) return jsonBuffer;
    for (int i = 0; i < accountCount; i++) {
        if (strEqCI(accounts[i].email, email)) {
            if (!verifySecret(pass, accounts[i].salt, accounts[i].hash)) return jsonBuffer;
            if (accounts[i].patientId <= 0) accounts[i].patientId = ensurePatientForUser(accounts[i].name, accounts[i].email, 0);
            int off = 0;
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"user\",\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, accounts[i].patientId);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].name);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].email);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
            return jsonBuffer;
        }
    }
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_patient_or_admin(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!email || !email[0]) return jsonBuffer;
    for (int i = 0; i < docAuthCount; i++) {
        if (strEqCI(docAuths[i].email, email)) return jsonBuffer;
    }
    if (adminAcc.exists && strEqCI(adminAcc.email, email)) {
        if (!verifySecret(pass, adminAcc.salt, adminAcc.hash)) return jsonBuffer;
        int off = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"admin\",\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.name[0] ? adminAcc.name : "Sistem Yöneticisi");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.email);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
        return jsonBuffer;
    }
    return wasm_login_user(email, pass);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_users_full() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < accountCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, accounts[i].patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].email);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"salt\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].salt);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"hash\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].hash);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Ortak Profil & Sifre Yonetimi (Tum Roller) ===================== */

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_account_profile() {
    if (!isSessionValid()) return "{}";
    resolveSessionBindings();
    int off = 0;

    if (isRoleUser()) {
        Patient *p = searchAVL(patientRoot, sesPatientId);
        if (!p) return "{}";
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"user\",\"accountNo\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, p->id);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p->name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p->email[0] ? p->email : sesEmail);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"phone\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p->phone);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"age\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, p->age);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"tc\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p->tc);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"bloodType\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p->bloodType);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"address\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p->address);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
        return jsonBuffer;
    }

    if (isRoleDoctor()) {
        int di = findDoctorIndexById(sesDocId);
        if (di < 0) return "{}";
        Doctor *d = &doctors[di];
        const char *em = sesEmail;
        for (int k = 0; k < docAuthCount; k++) if (docAuths[k].docId == d->docId && docAuths[k].email[0]) { em = docAuths[k].email; break; }
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"doctor\",\"accountNo\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, d->docId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, d->name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, em);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"phone\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, d->phone);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinicIndex\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, d->clinicIndex);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicNameById(d->clinicIndex));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, d->seniority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
        return jsonBuffer;
    }

    if (isRoleAdmin()) {
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"admin\",\"accountNo\":1,\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.name[0] ? adminAcc.name : "Sistem Yöneticisi");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.email);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"phone\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.phone);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
        return jsonBuffer;
    }
    return "{}";
}

EMSCRIPTEN_KEEPALIVE
int wasm_update_account_profile(const char *name, const char *email, const char *phone, int age, const char *tc, const char *bloodType, const char *address) {
    if (!isSessionValid()) return -1;
    if (!email || !email[0]) return -3;
    resolveSessionBindings();

    if (isRoleUser()) {
        if (isEmailTakenByOther(email, "user", sesPatientId)) return -2;
        Patient *p = searchAVL(patientRoot, sesPatientId);
        if (!p) return 0;
        if (name && name[0]) { safeCopy(p->name, sizeof p->name, name); safeCopy(sesName, sizeof sesName, name); }
        safeCopy(p->email, sizeof p->email, email);
        safeCopy(sesEmail, sizeof sesEmail, email);
        if (phone) safeCopy(p->phone, sizeof p->phone, phone);
        if (age > 0 && age < 130) p->age = age;
        if (tc && tc[0]) safeCopy(p->tc, sizeof p->tc, tc);
        if (bloodType) safeCopy(p->bloodType, sizeof p->bloodType, bloodType);
        if (address) safeCopy(p->address, sizeof p->address, address);
        for (int i = 0; i < accountCount; i++) {
            if (accounts[i].patientId == sesPatientId) {
                if (name && name[0]) safeCopy(accounts[i].name, sizeof accounts[i].name, name);
                safeCopy(accounts[i].email, sizeof accounts[i].email, email);
                break;
            }
        }
        if (trieRoot) freeTrie(trieRoot);
        trieRoot = createTrieNode();
        rebuildTrieFromAVL(patientRoot);
        return 1;
    }

    if (isRoleDoctor()) {
        if (isEmailTakenByOther(email, "doctor", sesDocId)) return -2;
        int di = findDoctorIndexById(sesDocId);
        if (di < 0) return 0;
        if (phone) safeCopy(doctors[di].phone, sizeof doctors[di].phone, phone);
        if (name && name[0] && strcmp(doctors[di].name, name) != 0) {
            char oldName[64];
            safeCopy(oldName, sizeof oldName, doctors[di].name);
            safeCopy(doctors[di].name, sizeof doctors[di].name, name);
            safeCopy(sesDoc, sizeof sesDoc, name);
            for (int i = 0; i < appCount; i++) {
                if (appointments[i].doctorId == sesDocId || strcmp(appointments[i].doctor, oldName) == 0) {
                    safeCopy(appointments[i].doctor, sizeof appointments[i].doctor, name);
                }
            }
            for (int i = 0; i < onlineCount; i++) {
                if (onlineApps[i].doctorId == sesDocId || strcmp(onlineApps[i].doctor, oldName) == 0) {
                    safeCopy(onlineApps[i].doctor, sizeof onlineApps[i].doctor, name);
                }
            }
            rebuildCatalogTrie();
        }
        for (int k = 0; k < docAuthCount; k++) {
            if (docAuths[k].docId == sesDocId) { safeCopy(docAuths[k].email, sizeof docAuths[k].email, email); break; }
        }
        safeCopy(sesEmail, sizeof sesEmail, email);
        return 1;
    }

    if (isRoleAdmin()) {
        if (isEmailTakenByOther(email, "admin", 0)) return -2;
        if (name && name[0]) { safeCopy(adminAcc.name, sizeof adminAcc.name, name); safeCopy(sesName, sizeof sesName, name); }
        safeCopy(adminAcc.email, sizeof adminAcc.email, email);
        safeCopy(sesEmail, sizeof sesEmail, email);
        if (phone) safeCopy(adminAcc.phone, sizeof adminAcc.phone, phone);
        return 1;
    }

    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_change_account_password(const char *currentPass, const char *newPass, const char *newSaltHex) {
    if (!isSessionValid()) return -1;
    if (!currentPass || !newPass || strlen(newPass) < 6 || !newSaltHex) return -3;
    uint8_t salt[32];
    int slen = hexToBytes(newSaltHex, salt, 32);
    if (slen <= 0) return -3;
    resolveSessionBindings();

    uint8_t out[32];
    char newHash[65];

    if (isRoleUser()) {
        for (int i = 0; i < accountCount; i++) {
            if (accounts[i].patientId == sesPatientId) {
                if (!verifySecret(currentPass, accounts[i].salt, accounts[i].hash)) return -2;
                pbkdf2_sha256((const uint8_t*)newPass, strlen(newPass), salt, (size_t)slen, PBKDF2_ITER, out);
                bytesToHex(out, 32, newHash);
                safeCopy(accounts[i].salt, sizeof accounts[i].salt, newSaltHex);
                safeCopy(accounts[i].hash, sizeof accounts[i].hash, newHash);
                return 1;
            }
        }
        return 0;
    }

    if (isRoleDoctor()) {
        for (int i = 0; i < docAuthCount; i++) {
            if (docAuths[i].docId == sesDocId) {
                if (!verifySecret(currentPass, docAuths[i].salt, docAuths[i].hash)) return -2;
                pbkdf2_sha256((const uint8_t*)newPass, strlen(newPass), salt, (size_t)slen, PBKDF2_ITER, out);
                bytesToHex(out, 32, newHash);
                safeCopy(docAuths[i].salt, sizeof docAuths[i].salt, newSaltHex);
                safeCopy(docAuths[i].hash, sizeof docAuths[i].hash, newHash);
                return 1;
            }
        }
        return 0;
    }

    if (isRoleAdmin()) {
        if (!adminAcc.exists || !verifySecret(currentPass, adminAcc.salt, adminAcc.hash)) return -2;
        pbkdf2_sha256((const uint8_t*)newPass, strlen(newPass), salt, (size_t)slen, PBKDF2_ITER, out);
        bytesToHex(out, 32, newHash);
        safeCopy(adminAcc.salt, sizeof adminAcc.salt, newSaltHex);
        safeCopy(adminAcc.hash, sizeof adminAcc.hash, newHash);
        return 1;
    }

    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_admin_full() {
    if (!isRoleAdmin() || !adminAcc.exists) return "{}";
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.email);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.name);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"phone\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.phone);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"salt\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.salt);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"hash\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.hash);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_self_doctor_auth() {
    if (!isRoleDoctor() || sesDocId <= 0) return "{}";
    int di = findDoctorIndexById(sesDocId);
    if (di < 0) return "{}";
    for (int i = 0; i < docAuthCount; i++) {
        if (docAuths[i].docId == sesDocId) {
            int off = 0;
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"docId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, sesDocId);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctors[di].name);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"phone\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctors[di].phone);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, docAuths[i].email);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"salt\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, docAuths[i].salt);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"hash\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, docAuths[i].hash);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
            return jsonBuffer;
        }
    }
    return "{}";
}

/* ===================== Baslatma & Klinik / Doktor Listeleme ===================== */

EMSCRIPTEN_KEEPALIVE
void wasm_init() {
    initStack(&undoStack);
    initStack(&redoStack);
    historyDirty = 0;
    initQueue(&waitingQueue);
    initMinHeap(&triageHeap);
    docScheduleCount = 0;
    examCount = 0; prescCount = 0; labTestCount = 0;
    memset(blockedEdge, 0, sizeof(blockedEdge));
    seedDefaultClinics();
    if (trieRoot) freeTrie(trieRoot);
    trieRoot = createTrieNode();
    rebuildCatalogTrie();
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_all() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < doctorCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        char email[80]; const char *em = NULL;
        for (int k = 0; k < docAuthCount; k++) if (docAuths[k].docId == doctors[i].docId && docAuths[k].email[0]) { em = docAuths[k].email; break; }
        if (!em) { snprintf(email, sizeof email, "dr%d@medeniyet.edu.tr", doctors[i].docId); em = email; }
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"id\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctors[i].docId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinicIndex\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctors[i].clinicIndex);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicNameById(doctors[i].clinicIndex));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctors[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctors[i].seniority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"phone\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctors[i].phone);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, em);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_by_clinic(int clinicIdx) {
    Doctor deptDocs[MAX_DOCTORS];
    int count = 0;
    for (int i = 0; i < doctorCount; i++) if (doctors[i].clinicIndex == clinicIdx) deptDocs[count++] = doctors[i];
    if (count > 1) quickSortDoctors(deptDocs, 0, count - 1);
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < count; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"id\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, deptDocs[i].docId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, deptDocs[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, deptDocs[i].seniority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== 3. Hasta (AVL + Trie) CRUD & Profil ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_add_patient(int id, const char *name, int age) {
    if (id <= 0) id = nextPatientSeq++;
    if (searchAVL(patientRoot, id) != NULL) return 0;
    patientRoot = insertAVL(patientRoot, id, name ? name : "", age);
    if (!trieRoot) trieRoot = createTrieNode();
    trieInsert(trieRoot, name ? name : "", id);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_patient_full(int id, const char *name, int age, const char *tc, const char *phone, const char *email, const char *bloodType, const char *address) {
    if (id <= 0) id = nextPatientSeq++;
    Patient *p = searchAVL(patientRoot, id);
    if (!p) {
        patientRoot = insertAVL(patientRoot, id, name ? name : "", age);
        p = searchAVL(patientRoot, id);
    }
    if (!p) return 0;
    if (name && name[0]) safeCopy(p->name, sizeof p->name, name);
    if (age > 0) p->age = age;
    if (tc && tc[0]) safeCopy(p->tc, sizeof p->tc, tc);
    if (phone && phone[0]) safeCopy(p->phone, sizeof p->phone, phone);
    if (email && email[0]) safeCopy(p->email, sizeof p->email, email);
    if (bloodType && bloodType[0]) safeCopy(p->bloodType, sizeof p->bloodType, bloodType);
    if (address && address[0]) safeCopy(p->address, sizeof p->address, address);
    if (!trieRoot) trieRoot = createTrieNode();
    trieInsert(trieRoot, p->name, p->id);
    return p->id;
}

EMSCRIPTEN_KEEPALIVE
int wasm_admin_save_patient(int id, const char *name, int age, const char *tc, const char *phone, const char *email, const char *bloodType, const char *address) {
    if (!isRoleAdmin()) return -1;
    if (!name || !name[0]) return -2;
    int targetId = (id > 0) ? id : nextPatientSeq++;
    int res = wasm_load_patient_full(targetId, name, age > 0 ? age : 30, tc, phone, email, bloodType, address);
    if (trieRoot) freeTrie(trieRoot);
    trieRoot = createTrieNode();
    rebuildTrieFromAVL(patientRoot);
    return res;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_my_profile() {
    if (!isRoleUser()) return "{}";
    if (sesPatientId <= 0) resolveSessionBindings();
    Patient *p = searchAVL(patientRoot, sesPatientId);
    if (!p) return "{}";
    appendPatientJson(jsonBuffer, JSON_BUF_CAP, 0, p);
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_update_my_profile(const char *name, int age, const char *tc, const char *phone, const char *bloodType, const char *address) {
    if (!isRoleUser()) return -1;
    if (sesPatientId <= 0) resolveSessionBindings();
    Patient *p = searchAVL(patientRoot, sesPatientId);
    if (!p) return 0;
    return wasm_update_account_profile(name, p->email[0] ? p->email : sesEmail, phone, age, tc, bloodType, address);
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_patient(int id) {
    if (isSessionValid() && !isRoleAdmin()) return -1;
    if (searchAVL(patientRoot, id) == NULL) return 0;
    patientRoot = deleteAVL(patientRoot, id);
    if (trieRoot) freeTrie(trieRoot);
    trieRoot = createTrieNode();
    rebuildTrieFromAVL(patientRoot);
    return 1;
}

static void collectAssignedPatientsAVL(Patient *root, int docId, int *first, int *off) {
    if (!root) return;
    collectAssignedPatientsAVL(root->left, docId, first, off);
    if (isPatientAssignedToDoctor(root->id, docId)) {
        if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
        *first = 0;
        *off = appendPatientJson(jsonBuffer, JSON_BUF_CAP, *off, root);
    }
    collectAssignedPatientsAVL(root->right, docId, first, off);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_assigned_patients() {
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    if (isRoleAdmin()) inorderToJson(patientRoot, &first, &off);
    else if (isRoleDoctor() && sesDocId > 0) collectAssignedPatientsAVL(patientRoot, sesDocId, &first, &off);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_patients() {
    if (isRoleUser()) return "[]";
    if (isRoleDoctor()) return wasm_get_assigned_patients();
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    inorderToJson(patientRoot, &first, &off);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_trie_search_patients(const char *prefix) {
    if (isRoleUser()) return "[]";
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    if (trieRoot && prefix) {
        char norm[128]; normalizeTurkishAscii(prefix, norm, sizeof norm);
        int s = 0; while (norm[s] == ' ') s++;
        TrieNode *cur = trieRoot; int ok = (norm[s] != '\0');
        for (int i = s; ok && norm[i]; i++) {
            int idx = charToIdx(norm[i]); if (idx < 0) continue;
            if (!cur->children[idx]) { ok = 0; break; }
            cur = cur->children[idx];
        }
        if (ok) {
            int first = 1, seen[MAX_RECORDS], sc = 0;
            collectTriePatients(cur, &first, &off, seen, &sc);
        }
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_trie_search_catalog(const char *prefix, int limit) {
    int off = 0;
    if (limit <= 0 || limit > 40) limit = 10;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    if (catalogTrieRoot && prefix) {
        char norm[128]; normalizeTurkishAscii(prefix, norm, sizeof norm);
        int s = 0; while (norm[s] == ' ') s++;
        CatalogTrieNode *cur = catalogTrieRoot; int ok = (norm[s] != '\0');
        for (int i = s; ok && norm[i]; i++) {
            int idx = charToIdx(norm[i]); if (idx < 0) continue;
            if (!cur->children[idx]) { ok = 0; break; }
            cur = cur->children[idx];
        }
        if (ok) { int first = 1, seen[64], sc = 0; collectCatalogTrie(cur, &first, &off, seen, &sc, limit); }
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== 4. Randevu CRUD + Stack (Geri Al / Yinele / Kaydet) ===================== */

static int addAppointmentCore(int appId, int patientId, int doctorId, int clinicId, const char *clinic, const char *doctor, const char *date, int timeSlot, const char *status, const char *channel, int recordHistory) {
    if (appCount >= MAX_RECORDS) return -2;
    if (searchAVL(patientRoot, patientId) == NULL) return -1;
    if (!clinic) clinic = "";
    if (!doctor) doctor = "";
    if (!date) date = "";

    int resolvedDocId = (doctorId > 0) ? doctorId : findDoctorIdByName(doctor);
    const char *resolvedDocName = doctor[0] ? doctor : doctorNameById(resolvedDocId);
    int resolvedClinicId = (clinicId >= 0 && clinicId < clinicCount && clinicUnits[clinicId].active) ? clinicId : findClinicIdByName(clinic);
    const char *resolvedClinicName = clinic[0] ? clinic : clinicNameById(resolvedClinicId);

    int aid = (appId > 0) ? appId : nextAppSeq++;
    if (aid >= nextAppSeq) nextAppSeq = aid + 1;

    for (int i = 0; i < appCount; i++) {
        if (appointments[i].appId == aid) return -4;
        if (strcmp(appointments[i].status, "İptal") != 0 &&
            strcmp(appointments[i].doctor, resolvedDocName) == 0 &&
            strcmp(appointments[i].date, date) == 0 &&
            appointments[i].timeSlot == timeSlot) return -3;
    }
    char iso[12]; trToIso(date, iso);
    if (iso[0] && isOnlineSlotBooked(resolvedDocName, iso, timeSlot)) return -3;

    Appointment a;
    memset(&a, 0, sizeof a);
    a.appId = aid; a.patientId = patientId; a.doctorId = resolvedDocId; a.clinicId = resolvedClinicId;
    safeCopy(a.clinic, sizeof a.clinic, resolvedClinicName);
    safeCopy(a.doctor, sizeof a.doctor, resolvedDocName);
    safeCopy(a.date, sizeof a.date, date);
    a.timeSlot = timeSlot;
    safeCopy(a.status, sizeof a.status, (status && status[0]) ? status : "Onaylandı");
    safeCopy(a.channel, sizeof a.channel, (channel && channel[0]) ? channel : "poliklinik");
    appointments[appCount++] = a;

    if (recordHistory) {
        Action act;
        memset(&act, 0, sizeof act);
        safeCopy(act.type, sizeof act.type, "ADD");
        act.app = a;
        push(&undoStack, act);
        initStack(&redoStack);
        historyDirty = 0;
    }
    return aid;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_appointment(int appId, int patientId, const char *clinic, const char *doctor, const char *date, int timeSlot) {
    if (isRoleDoctor()) return -5;
    int targetPid = isRoleUser() ? sesPatientId : patientId;
    int r = addAppointmentCore(appId, targetPid, 0, -1, clinic, doctor, date, timeSlot, "Onaylandı", "poliklinik", 1);
    return (r > 0) ? 1 : r;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_appointment_full(int appId, int patientId, int doctorId, int clinicId, const char *clinic, const char *doctor, const char *date, int timeSlot, const char *status, const char *channel) {
    int r = addAppointmentCore(appId, patientId, doctorId, clinicId, clinic, doctor, date, timeSlot, status, channel, 0);
    return (r > 0) ? 1 : r;
}

EMSCRIPTEN_KEEPALIVE
int wasm_doctor_book_for_patient(int patientId, const char *date, int timeSlot) {
    if (!isRoleDoctor() || sesDocId <= 0) return -1;
    if (!isPatientAssignedToDoctor(patientId, sesDocId)) return -6;
    int di = findDoctorIndexById(sesDocId);
    if (di < 0) return -1;
    return addAppointmentCore(0, patientId, sesDocId, doctors[di].clinicIndex, clinicNameById(doctors[di].clinicIndex), doctors[di].name, date, timeSlot, "Onaylandı", "kontrol", 1);
}

EMSCRIPTEN_KEEPALIVE
int wasm_update_appointment_status(int appId, const char *newStatus) {
    if (!isSessionValid() || !newStatus || !newStatus[0]) return -1;
    for (int i = 0; i < appCount; i++) {
        if (appointments[i].appId == appId) {
            if (isRoleAdmin()) { safeCopy(appointments[i].status, sizeof appointments[i].status, newStatus); return 1; }
            if (isRoleDoctor()) { if (appointments[i].doctorId != sesDocId) return -2; safeCopy(appointments[i].status, sizeof appointments[i].status, newStatus); return 1; }
            if (isRoleUser()) { if (appointments[i].patientId != sesPatientId) return -2; if (strcmp(newStatus, "İptal") != 0) return -3; safeCopy(appointments[i].status, sizeof appointments[i].status, "İptal"); return 1; }
            return -1;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_appointment(int appId) {
    for (int i = 0; i < appCount; i++) {
        if (appointments[i].appId == appId) {
            if (isRoleUser() && appointments[i].patientId != sesPatientId) return -1;
            if (isRoleDoctor() && appointments[i].doctorId != sesDocId) return -1;
            break;
        }
    }
    Appointment removed;
    if (removeAppointmentById(appId, &removed)) {
        Action act;
        memset(&act, 0, sizeof act);
        safeCopy(act.type, sizeof act.type, "DELETE");
        act.app = removed;
        push(&undoStack, act);
        initStack(&redoStack);
        historyDirty = 0;
        return 1;
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE int wasm_clear_history() { initStack(&undoStack); initStack(&redoStack); historyDirty = 0; return 1; }
EMSCRIPTEN_KEEPALIVE int wasm_can_undo() { return undoStack.top >= 0 ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE int wasm_can_redo() { return redoStack.top >= 0 ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE int wasm_is_history_dirty() { return historyDirty ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE int wasm_set_history_dirty(int d) { historyDirty = d ? 1 : 0; return historyDirty; }
EMSCRIPTEN_KEEPALIVE int wasm_mark_history_saved() { historyDirty = 0; return 1; }

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_history_counts() {
    static char hcbuf[128];
    snprintf(hcbuf, sizeof hcbuf, "{\"undo\":%d,\"redo\":%d,\"dirty\":%d}", undoStack.top + 1, redoStack.top + 1, historyDirty ? 1 : 0);
    return hcbuf;
}

static int appExistsById(int aid) {
    for (int i = 0; i < appCount; i++) if (appointments[i].appId == aid) return 1;
    return 0;
}
static int onlineExistsById(int aid) {
    for (int i = 0; i < onlineCount; i++) if (onlineApps[i].appId == aid) return 1;
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_undo() {
    if (undoStack.top < 0) return 0;
    Action last = pop(&undoStack);
    if (strcmp(last.type, "ADD") == 0) {
        if (removeAppointmentById(last.app.appId, NULL)) { push(&redoStack, last); historyDirty = 1; return 1; }
    } else if (strcmp(last.type, "DELETE") == 0) {
        if (appCount < MAX_RECORDS && !appExistsById(last.app.appId)) { appointments[appCount++] = last.app; push(&redoStack, last); historyDirty = 1; return 2; }
    } else if (strcmp(last.type, "ADD_ONLINE") == 0) {
        if (removeOnlineById(last.oapp.appId, NULL)) { push(&redoStack, last); historyDirty = 1; return 3; }
    } else if (strcmp(last.type, "DEL_ONLINE") == 0) {
        if (onlineCount < MAX_RECORDS && !onlineExistsById(last.oapp.appId)) { onlineApps[onlineCount++] = last.oapp; push(&redoStack, last); historyDirty = 1; return 4; }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_redo() {
    if (redoStack.top < 0) return 0;
    Action act = pop(&redoStack);
    if (strcmp(act.type, "ADD") == 0) {
        if (appCount < MAX_RECORDS && !appExistsById(act.app.appId)) { appointments[appCount++] = act.app; push(&undoStack, act); historyDirty = 1; return 1; }
    } else if (strcmp(act.type, "DELETE") == 0) {
        if (removeAppointmentById(act.app.appId, NULL)) { push(&undoStack, act); historyDirty = 1; return 2; }
    } else if (strcmp(act.type, "ADD_ONLINE") == 0) {
        if (onlineCount < MAX_RECORDS && !onlineExistsById(act.oapp.appId)) { onlineApps[onlineCount++] = act.oapp; push(&undoStack, act); historyDirty = 1; return 3; }
    } else if (strcmp(act.type, "DEL_ONLINE") == 0) {
        if (removeOnlineById(act.oapp.appId, NULL)) { push(&undoStack, act); historyDirty = 1; return 4; }
    }
    return 0;
}

static int appendAppointmentJson(char *dst, int cap, int off, Appointment *a);

static int appendActionJson(char *dst, int cap, int off, Action *act) {
    int isOn = (strcmp(act->type, "ADD_ONLINE") == 0 || strcmp(act->type, "DEL_ONLINE") == 0);
    off = japp(dst, cap, off, "{\"type\":\""); off = jappEsc(dst, cap, off, act->type);
    off = japp(dst, cap, off, "\",\"isOnline\":"); off = jappInt(dst, cap, off, isOn);
    if (isOn) {
        off = japp(dst, cap, off, ",\"oapp\":");
        off = appendOnlineJson(dst, cap, off, &act->oapp);
    } else {
        off = japp(dst, cap, off, ",\"app\":");
        off = appendAppointmentJson(dst, cap, off, &act->app);
    }
    off = japp(dst, cap, off, "}");
    return off;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_export_history_json() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"dirty\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, historyDirty ? 1 : 0);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"undo\":[");
    for (int i = 0; i <= undoStack.top; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = appendActionJson(jsonBuffer, JSON_BUF_CAP, off, &undoStack.items[i]);
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "],\"redo\":[");
    for (int i = 0; i <= redoStack.top; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = appendActionJson(jsonBuffer, JSON_BUF_CAP, off, &redoStack.items[i]);
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_history_app(int isRedo, const char *type, int appId, int patientId, int doctorId, int clinicId, const char *clinic, const char *doctor, const char *date, int timeSlot, const char *status, const char *channel) {
    if (!type || !type[0]) return 0;
    Action act;
    memset(&act, 0, sizeof act);
    safeCopy(act.type, sizeof act.type, type);
    act.app.appId = appId; act.app.patientId = patientId; act.app.doctorId = doctorId; act.app.clinicId = clinicId;
    safeCopy(act.app.clinic, sizeof act.app.clinic, clinic);
    safeCopy(act.app.doctor, sizeof act.app.doctor, doctor);
    safeCopy(act.app.date, sizeof act.app.date, date);
    act.app.timeSlot = timeSlot;
    safeCopy(act.app.status, sizeof act.app.status, (status && status[0]) ? status : "Onaylandı");
    safeCopy(act.app.channel, sizeof act.app.channel, (channel && channel[0]) ? channel : "poliklinik");
    push(isRedo ? &redoStack : &undoStack, act);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_history_online(int isRedo, const char *type, int appId, int patientId, int doctorId, int clinicId, const char *clinic, const char *doctor, const char *dateISO, const char *day, const char *time, const char *patientName, const char *tc, const char *status) {
    if (!type || !type[0]) return 0;
    Action act;
    memset(&act, 0, sizeof act);
    safeCopy(act.type, sizeof act.type, type);
    act.oapp.appId = appId; act.oapp.patientId = patientId; act.oapp.doctorId = doctorId; act.oapp.clinicId = clinicId;
    safeCopy(act.oapp.clinic, sizeof act.oapp.clinic, clinic);
    safeCopy(act.oapp.doctor, sizeof act.oapp.doctor, doctor);
    safeCopy(act.oapp.dateISO, sizeof act.oapp.dateISO, dateISO);
    safeCopy(act.oapp.day, sizeof act.oapp.day, day);
    safeCopy(act.oapp.time, sizeof act.oapp.time, time);
    safeCopy(act.oapp.patientName, sizeof act.oapp.patientName, patientName);
    safeCopy(act.oapp.tc, sizeof act.oapp.tc, tc);
    safeCopy(act.oapp.status, sizeof act.oapp.status, (status && status[0]) ? status : "Onaylandı");
    push(isRedo ? &redoStack : &undoStack, act);
    return 1;
}

static int appendAppointmentJson(char *dst, int cap, int off, Appointment *a) {
    Patient *p = searchAVL(patientRoot, a->patientId);
    const char *pName = p ? p->name : "Bilinmeyen";
    const char *pTc = p ? p->tc : "";
    off = japp(dst, cap, off, "{\"appId\":"); off = jappInt(dst, cap, off, a->appId);
    off = japp(dst, cap, off, ",\"patientId\":"); off = jappInt(dst, cap, off, a->patientId);
    off = japp(dst, cap, off, ",\"doctorId\":"); off = jappInt(dst, cap, off, a->doctorId);
    off = japp(dst, cap, off, ",\"clinicId\":"); off = jappInt(dst, cap, off, a->clinicId);
    off = japp(dst, cap, off, ",\"patientName\":\""); off = jappEsc(dst, cap, off, pName);
    off = japp(dst, cap, off, "\",\"tc\":\""); off = jappEsc(dst, cap, off, pTc);
    off = japp(dst, cap, off, "\",\"clinic\":\""); off = jappEsc(dst, cap, off, a->clinic);
    off = japp(dst, cap, off, "\",\"doctor\":\""); off = jappEsc(dst, cap, off, a->doctor);
    off = japp(dst, cap, off, "\",\"date\":\""); off = jappEsc(dst, cap, off, a->date);
    off = japp(dst, cap, off, "\",\"timeSlot\":"); off = jappInt(dst, cap, off, a->timeSlot);
    off = japp(dst, cap, off, ",\"status\":\""); off = jappEsc(dst, cap, off, a->status[0] ? a->status : "Onaylandı");
    off = japp(dst, cap, off, "\",\"channel\":\""); off = jappEsc(dst, cap, off, a->channel[0] ? a->channel : "poliklinik");
    off = japp(dst, cap, off, "\"}");
    return off;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_appointments_sorted() {
    if (appCount > 1) mergeSortAppointments(appointments, 0, appCount - 1);
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < appCount; i++) {
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = appendAppointmentJson(jsonBuffer, JSON_BUF_CAP, off, &appointments[i]);
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_role_appointments(const char *dateFilterTr) {
    if (!isSessionValid()) return "[]";
    if (appCount > 1) mergeSortAppointments(appointments, 0, appCount - 1);
    int hasDate = (dateFilterTr && dateFilterTr[0] != '\0');
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < appCount; i++) {
        if (isRoleUser() && appointments[i].patientId != sesPatientId) continue;
        if (isRoleDoctor() && appointments[i].doctorId != sesDocId) continue;
        if (hasDate && strcmp(appointments[i].date, dateFilterTr) != 0) continue;
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = appendAppointmentJson(jsonBuffer, JSON_BUF_CAP, off, &appointments[i]);
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_slot_binary_search(const char *clinic, const char *date, int timeSlot) {
    if (appCount == 0 || !clinic || !date) return 0;
    static Appointment temp[MAX_RECORDS]; int cnt = 0;
    for (int i = 0; i < appCount; i++) if (strcmp(appointments[i].status, "İptal") != 0) temp[cnt++] = appointments[i];
    if (cnt == 0) return 0;
    mergeSortBySlot(temp, 0, cnt - 1);
    return (binarySearchSlot(temp, 0, cnt - 1, clinic, date, timeSlot) != -1) ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_doctor_slot_binary_search(const char *doctor, const char *date, int timeSlot) {
    if (!doctor || !date) return 0;
    if (appCount > 0) {
        static Appointment temp[MAX_RECORDS]; int cnt = 0;
        for (int i = 0; i < appCount; i++) if (strcmp(appointments[i].status, "İptal") != 0) temp[cnt++] = appointments[i];
        if (cnt > 0) {
            mergeSortByDoctorSlot(temp, 0, cnt - 1);
            if (binarySearchDoctorSlot(temp, 0, cnt - 1, doctor, date, timeSlot) != -1) return 1;
        }
    }
    char iso[12]; trToIso(date, iso);
    return (iso[0] && isOnlineSlotBooked(doctor, iso, timeSlot)) ? 1 : 0;
}

/* ===================== 5. Muayene (Examination) CRUD ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_load_examination(int examId, int patientId, int doctorId, int clinicId, int appointmentId, const char *date, const char *complaint, const char *diagnosis, const char *notes) {
    if (examCount >= MAX_EXAMS) return -2;
    int eid = (examId > 0) ? examId : nextExamSeq++;
    if (eid >= nextExamSeq) nextExamSeq = eid + 1;
    for (int i = 0; i < examCount; i++) if (exams[i].examId == eid) return eid;
    Examination *e = &exams[examCount++];
    e->examId = eid; e->patientId = patientId; e->doctorId = doctorId; e->clinicId = clinicId; e->appointmentId = appointmentId;
    safeCopy(e->date, sizeof e->date, date);
    safeCopy(e->complaint, sizeof e->complaint, complaint);
    safeCopy(e->diagnosis, sizeof e->diagnosis, diagnosis);
    safeCopy(e->notes, sizeof e->notes, notes);
    return eid;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_examination(int patientId, int appointmentId, const char *date, const char *complaint, const char *diagnosis, const char *notes) {
    if (!isRoleDoctor() && !isRoleAdmin()) return -1;
    if (searchAVL(patientRoot, patientId) == NULL) return -3;
    int docId = isRoleDoctor() ? sesDocId : 0;
    int cid = isRoleDoctor() ? sesClinicId : 0;
    if (isRoleDoctor() && !isPatientAssignedToDoctor(patientId, docId)) return -4;
    if (isRoleAdmin() && appointmentId > 0) {
        for (int i = 0; i < appCount; i++) if (appointments[i].appId == appointmentId) { docId = appointments[i].doctorId; cid = appointments[i].clinicId; break; }
    }
    int eid = wasm_load_examination(0, patientId, docId, cid, appointmentId, date, complaint, diagnosis, notes);
    if (eid > 0 && appointmentId > 0) {
        for (int i = 0; i < appCount; i++) if (appointments[i].appId == appointmentId) { safeCopy(appointments[i].status, sizeof appointments[i].status, "Tamamlandı"); break; }
    }
    return eid;
}

EMSCRIPTEN_KEEPALIVE
int wasm_update_examination_note(int examId, const char *diagnosis, const char *notes) {
    if (!isRoleDoctor() && !isRoleAdmin()) return -1;
    for (int i = 0; i < examCount; i++) {
        if (exams[i].examId == examId) {
            if (isRoleDoctor() && exams[i].doctorId != sesDocId) return -2;
            if (diagnosis && diagnosis[0]) safeCopy(exams[i].diagnosis, sizeof exams[i].diagnosis, diagnosis);
            if (notes) safeCopy(exams[i].notes, sizeof exams[i].notes, notes);
            return 1;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_examination(int examId) {
    if (!isRoleAdmin()) return -1;
    for (int i = 0; i < examCount; i++) {
        if (exams[i].examId == examId) {
            for (int j = i; j < examCount - 1; j++) exams[j] = exams[j + 1];
            examCount--; return 1;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_examinations(int filterPatientId) {
    if (!isSessionValid()) return "[]";
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = examCount - 1; i >= 0; i--) {
        Examination *e = &exams[i];
        if (isRoleUser() && e->patientId != sesPatientId) continue;
        if (isRoleDoctor() && !isPatientAssignedToDoctor(e->patientId, sesDocId)) continue;
        if (filterPatientId > 0 && e->patientId != filterPatientId) continue;
        Patient *p = searchAVL(patientRoot, e->patientId);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"examId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, e->examId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, e->patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientName\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p ? p->name : "Bilinmeyen");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"doctorId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, e->doctorId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"doctorName\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctorNameById(e->doctorId));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinicId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, e->clinicId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicNameById(e->clinicId));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"appointmentId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, e->appointmentId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"date\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, e->date);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"complaint\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, e->complaint);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"diagnosis\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, e->diagnosis);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"notes\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, e->notes);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== 6. Recete (Prescription) CRUD ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_load_prescription(int prescId, int examId, int patientId, int doctorId, const char *date, const char *medications, const char *dosage, const char *notes) {
    if (prescCount >= MAX_PRESCS) return -2;
    int pid = (prescId > 0) ? prescId : nextPrescSeq++;
    if (pid >= nextPrescSeq) nextPrescSeq = pid + 1;
    for (int i = 0; i < prescCount; i++) if (prescs[i].prescId == pid) return pid;
    Prescription *r = &prescs[prescCount++];
    r->prescId = pid; r->examId = examId; r->patientId = patientId; r->doctorId = doctorId;
    safeCopy(r->date, sizeof r->date, date);
    safeCopy(r->medications, sizeof r->medications, medications);
    safeCopy(r->dosage, sizeof r->dosage, dosage);
    safeCopy(r->notes, sizeof r->notes, notes);
    return pid;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_prescription(int examId, int patientId, const char *date, const char *medications, const char *dosage, const char *notes) {
    if (!isRoleDoctor() && !isRoleAdmin()) return -1;
    if (searchAVL(patientRoot, patientId) == NULL) return -3;
    int docId = isRoleDoctor() ? sesDocId : 0;
    if (isRoleDoctor() && !isPatientAssignedToDoctor(patientId, docId)) return -4;
    if (!medications || !medications[0]) return -5;
    return wasm_load_prescription(0, examId, patientId, docId, date, medications, dosage, notes);
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_prescription(int prescId) {
    if (!isRoleDoctor() && !isRoleAdmin()) return -1;
    for (int i = 0; i < prescCount; i++) {
        if (prescs[i].prescId == prescId) {
            if (isRoleDoctor() && prescs[i].doctorId != sesDocId) return -2;
            for (int j = i; j < prescCount - 1; j++) prescs[j] = prescs[j + 1];
            prescCount--; return 1;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_prescriptions(int filterPatientId) {
    if (!isSessionValid()) return "[]";
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = prescCount - 1; i >= 0; i--) {
        Prescription *r = &prescs[i];
        if (isRoleUser() && r->patientId != sesPatientId) continue;
        if (isRoleDoctor() && !isPatientAssignedToDoctor(r->patientId, sesDocId)) continue;
        if (filterPatientId > 0 && r->patientId != filterPatientId) continue;
        Patient *p = searchAVL(patientRoot, r->patientId);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"prescId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, r->prescId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"examId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, r->examId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, r->patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientName\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p ? p->name : "Bilinmeyen");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"doctorId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, r->doctorId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"doctorName\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctorNameById(r->doctorId));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"date\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, r->date);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"medications\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, r->medications);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"dosage\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, r->dosage);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"notes\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, r->notes);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== 7. Tahlil (LabTest) CRUD ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_load_lab_test(int testId, int patientId, int doctorId, int clinicId, const char *date, const char *category, const char *title, const char *resultValue, const char *referenceRange, const char *summary, const char *status) {
    if (labTestCount >= MAX_TESTS) return -2;
    int tid = (testId > 0) ? testId : nextTestSeq++;
    if (tid >= nextTestSeq) nextTestSeq = tid + 1;
    for (int i = 0; i < labTestCount; i++) if (labTests[i].testId == tid) return tid;
    LabTest *t = &labTests[labTestCount++];
    t->testId = tid; t->patientId = patientId; t->doctorId = doctorId; t->clinicId = clinicId;
    safeCopy(t->date, sizeof t->date, date);
    safeCopy(t->category, sizeof t->category, (category && category[0]) ? category : "Laboratuvar");
    safeCopy(t->title, sizeof t->title, title);
    safeCopy(t->resultValue, sizeof t->resultValue, resultValue);
    safeCopy(t->referenceRange, sizeof t->referenceRange, referenceRange);
    safeCopy(t->summary, sizeof t->summary, summary);
    safeCopy(t->status, sizeof t->status, (status && status[0]) ? status : "Hazır");
    return tid;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_lab_test(int patientId, int clinicId, const char *date, const char *category, const char *title, const char *resultValue, const char *referenceRange, const char *summary, const char *status) {
    if (!isRoleDoctor() && !isRoleAdmin()) return -1;
    if (searchAVL(patientRoot, patientId) == NULL) return -3;
    int docId = isRoleDoctor() ? sesDocId : 0;
    int cid = isRoleDoctor() ? sesClinicId : clinicId;
    if (isRoleDoctor() && !isPatientAssignedToDoctor(patientId, docId)) return -4;
    if (!title || !title[0]) return -5;
    return wasm_load_lab_test(0, patientId, docId, cid, date, category, title, resultValue, referenceRange, summary, status);
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_lab_test(int testId) {
    if (!isRoleDoctor() && !isRoleAdmin()) return -1;
    for (int i = 0; i < labTestCount; i++) {
        if (labTests[i].testId == testId) {
            if (isRoleDoctor() && labTests[i].doctorId != sesDocId) return -2;
            for (int j = i; j < labTestCount - 1; j++) labTests[j] = labTests[j + 1];
            labTestCount--; return 1;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_lab_tests(int filterPatientId) {
    if (!isSessionValid()) return "[]";
    int off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = labTestCount - 1; i >= 0; i--) {
        LabTest *t = &labTests[i];
        if (isRoleUser() && t->patientId != sesPatientId) continue;
        if (isRoleDoctor() && !isPatientAssignedToDoctor(t->patientId, sesDocId)) continue;
        if (filterPatientId > 0 && t->patientId != filterPatientId) continue;
        Patient *p = searchAVL(patientRoot, t->patientId);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"testId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, t->testId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, t->patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientName\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p ? p->name : "Bilinmeyen");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"tc\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, p ? p->tc : "");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"doctorId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, t->doctorId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"doctorName\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctorNameById(t->doctorId));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinicId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, t->clinicId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicNameById(t->clinicId));
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"date\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->date);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"category\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->category);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"title\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->title);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"resultValue\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->resultValue);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"referenceRange\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->referenceRange);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"summary\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->summary);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"status\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, t->status);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Kuyruk (FIFO) & Oncelikli Kuyruk (Min-Heap) ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_enqueue_waiting(int patientId, const char *name, const char *clinic, int priority) {
    QueueItem item = {patientId, "", "", priority > 0 ? priority : 1, 0};
    safeCopy(item.name, sizeof item.name, name); safeCopy(item.clinic, sizeof item.clinic, clinic);
    return enqueue(&waitingQueue, item);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_dequeue_waiting() {
    QueueItem out; if (!dequeue(&waitingQueue, &out)) return "{}";
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.patientId);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.name);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.clinic);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.priority);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_waiting_queue() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < waitingQueue.count; i++) {
        int idx = (waitingQueue.front + i) % MAX_RECORDS;
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].priority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_pq_enqueue(int patientId, const char *name, const char *clinic, int priority) {
    QueueItem item = {patientId, "", "", (priority >= 1 && priority <= 5) ? priority : 3, 0};
    safeCopy(item.name, sizeof item.name, name); safeCopy(item.clinic, sizeof item.clinic, clinic);
    return heapPush(&triageHeap, item);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_pq_dequeue() {
    QueueItem out; if (!heapPop(&triageHeap, &out)) return "{}";
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.patientId);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.name);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.clinic);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.priority);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_pq_get() {
    static MinHeap copy; copy = triageHeap;
    int off = 0, first = 1; QueueItem cur;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    while (heapPop(&copy, &cur)) {
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, cur.patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, cur.name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, cur.clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, cur.priority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Graf: Dijkstra + BFS + Dinamik Kapali Koridor ===================== */

EMSCRIPTEN_KEEPALIVE const char* wasm_get_nodes() { int off = 0; off = japp(jsonBuffer, JSON_BUF_CAP, off, "["); for (int i = 0; i < MAX_NODES; i++) { if (i) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); off = japp(jsonBuffer, JSON_BUF_CAP, off, "\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, nodeNames[i]); off = japp(jsonBuffer, JSON_BUF_CAP, off, "\""); } return japp(jsonBuffer, JSON_BUF_CAP, off, "]"), jsonBuffer; }
EMSCRIPTEN_KEEPALIVE int wasm_set_edge_blocked(int u, int v, int blocked) { if (u < 0 || u >= MAX_NODES || v < 0 || v >= MAX_NODES || u == v || graph[u][v] <= 0) return 0; blockedEdge[u][v] = blockedEdge[v][u] = blocked ? 1 : 0; return 1; }
EMSCRIPTEN_KEEPALIVE const char* wasm_get_blocked_edges() { int off = 0, first = 1; off = japp(jsonBuffer, JSON_BUF_CAP, off, "["); for (int i = 0; i < MAX_NODES; i++) for (int j = i + 1; j < MAX_NODES; j++) if (graph[i][j] > 0 && blockedEdge[i][j]) { if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); first = 0; char t[32]; snprintf(t, sizeof t, "[%d,%d]", i, j); off = japp(jsonBuffer, JSON_BUF_CAP, off, t); } return japp(jsonBuffer, JSON_BUF_CAP, off, "]"), jsonBuffer; }

EMSCRIPTEN_KEEPALIVE
const char* wasm_shortest_path_dijkstra(int src, int dst) {
    if (src < 0 || src >= MAX_NODES || dst < 0 || dst >= MAX_NODES) return "{\"distance\":-1,\"path\":[]}";
    int dist[MAX_NODES], vis[MAX_NODES], par[MAX_NODES];
    for (int i = 0; i < MAX_NODES; i++) { dist[i] = INF; vis[i] = 0; par[i] = -1; }
    dist[src] = 0;
    for (int c = 0; c < MAX_NODES; c++) {
        int u = -1, m = INF;
        for (int i = 0; i < MAX_NODES; i++) if (!vis[i] && dist[i] < m) { m = dist[i]; u = i; }
        if (u == -1) break;
        vis[u] = 1;
        for (int v = 0; v < MAX_NODES; v++) if (!vis[v] && graph[u][v] > 0 && !blockedEdge[u][v] && dist[u] + graph[u][v] < dist[v]) { dist[v] = dist[u] + graph[u][v]; par[v] = u; }
    }
    if (dist[dst] >= INF) return "{\"distance\":-1,\"path\":[]}";
    int path[MAX_NODES], len = 0; for (int cur = dst; cur != -1 && len < MAX_NODES; cur = par[cur]) path[len++] = cur;
    int off = 0; off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"distance\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, dist[dst]);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"path\":[");
    for (int i = len - 1; i >= 0; i--) { if (i < len - 1) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); off = japp(jsonBuffer, JSON_BUF_CAP, off, "\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, nodeNames[path[i]]); off = japp(jsonBuffer, JSON_BUF_CAP, off, "\""); }
    return japp(jsonBuffer, JSON_BUF_CAP, off, "]}"), jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_shortest_path_bfs(int src, int dst) {
    if (src < 0 || src >= MAX_NODES || dst < 0 || dst >= MAX_NODES) return "{\"hops\":-1,\"distance\":-1,\"path\":[]}";
    int vis[MAX_NODES] = {0}, par[MAX_NODES], q[MAX_NODES], f = 0, r = 0;
    for (int i = 0; i < MAX_NODES; i++) par[i] = -1;
    vis[src] = 1; q[r++] = src;
    while (f < r) { int u = q[f++]; if (u == dst) break; for (int v = 0; v < MAX_NODES; v++) if (!vis[v] && graph[u][v] > 0 && !blockedEdge[u][v]) { vis[v] = 1; par[v] = u; q[r++] = v; } }
    if (!vis[dst]) return "{\"hops\":-1,\"distance\":-1,\"path\":[]}";
    int path[MAX_NODES], len = 0; for (int cur = dst; cur != -1 && len < MAX_NODES; cur = par[cur]) path[len++] = cur;
    int td = 0; for (int i = len - 1; i > 0; i--) td += graph[path[i]][path[i - 1]];
    int off = 0; off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"hops\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, len - 1);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"distance\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, td);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"path\":[");
    for (int i = len - 1; i >= 0; i--) { if (i < len - 1) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); off = japp(jsonBuffer, JSON_BUF_CAP, off, "\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, nodeNames[path[i]]); off = japp(jsonBuffer, JSON_BUF_CAP, off, "\""); }
    return japp(jsonBuffer, JSON_BUF_CAP, off, "]}"), jsonBuffer;
}

/* ===================== CSV & JSON I/O + Klinik Durum Yedegi ===================== */

static int csvAppField(char *dst, int cap, int off, const char *src) {
    if (!src) src = "";
    int needQuote = 0;
    for (size_t i = 0; src[i] != '\0'; i++) {
        if (src[i] == ',' || src[i] == '"' || src[i] == '\n' || src[i] == '\r') { needQuote = 1; break; }
    }
    if (!needQuote) return japp(dst, cap, off, src);
    if (off < cap - 1) dst[off++] = '"';
    for (size_t i = 0; src[i] != '\0' && off + 2 < cap; i++) {
        if (src[i] == '"') { dst[off++] = '"'; dst[off++] = '"'; }
        else dst[off++] = src[i];
    }
    if (off < cap - 1) dst[off++] = '"';
    dst[off] = '\0';
    return off;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_export_csv() {
    int off = 0;
    jsonBuffer[0] = '\0';
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "appId,patientId,patientName,clinic,doctor,date,timeSlot,status\n");
    for (int i = 0; i < appCount && off < JSON_BUF_CAP - 1; i++) {
        Patient *p = searchAVL(patientRoot, appointments[i].patientId);
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].appId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = csvAppField(jsonBuffer, JSON_BUF_CAP, off, p ? p->name : "Bilinmeyen");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = csvAppField(jsonBuffer, JSON_BUF_CAP, off, appointments[i].clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = csvAppField(jsonBuffer, JSON_BUF_CAP, off, appointments[i].doctor);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = csvAppField(jsonBuffer, JSON_BUF_CAP, off, appointments[i].date);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].timeSlot);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = csvAppField(jsonBuffer, JSON_BUF_CAP, off, appointments[i].status[0] ? appointments[i].status : "Onaylandı");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\n");
    }
    return jsonBuffer;
}

static void trimCsvSpaces(char *s) {
    if (!s) return;
    int l = (int)strlen(s);
    while (l > 0 && (s[l - 1] == '\r' || s[l - 1] == '\n' || s[l - 1] == ' ' || s[l - 1] == '\t')) s[--l] = '\0';
    int st = 0;
    while (s[st] == ' ' || s[st] == '\t') st++;
    if (st > 0) memmove(s, s + st, (size_t)(l - st + 1));
}

static int parseCsvColumns(char *line, char *cols[], int maxCols) {
    int cc = 0;
    char *r = line;
    char *w = line;
    while (cc < maxCols) {
        while (*r == ' ' || *r == '\t') r++;
        cols[cc++] = w;
        if (*r == '"') {
            r++;
            while (*r) {
                if (*r == '"') {
                    if (r[1] == '"') { *w++ = '"'; r += 2; }
                    else { r++; break; }
                } else {
                    *w++ = *r++;
                }
            }
            while (*r && *r != ',') r++;
        } else {
            while (*r && *r != ',') *w++ = *r++;
        }
        int hasMore = (*r == ',');
        if (hasMore) r++;
        *w++ = '\0';
        if (!hasMore) break;
    }
    return cc;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_import_csv(const char *csvText) {
    if (isSessionValid() && !isRoleAdmin()) return "{\"added\":0,\"skipped\":0,\"error\":\"unauthorized\"}";
    int added = 0, skipped = 0;
    if (csvText && *csvText) {
        const char *p = csvText;
        if ((unsigned char)p[0] == 0xEF && (unsigned char)p[1] == 0xBB && (unsigned char)p[2] == 0xBF) p += 3;
        char line[1024];
        while (*p) {
            int li = 0, tooLong = 0;
            while (*p && *p != '\n' && *p != '\r') {
                if (li < (int)sizeof(line) - 1) line[li++] = *p;
                else tooLong = 1;
                p++;
            }
            line[li] = '\0';
            if (*p == '\r') p++;
            if (*p == '\n') p++;
            if (tooLong) { skipped++; continue; }

            trimCsvSpaces(line);
            if (!line[0] || strncmp(line, "appId", 5) == 0 || strncmp(line, "\"appId\"", 7) == 0) continue;

            char *cols[8];
            int cc = parseCsvColumns(line, cols, 8);
            for (int k = 0; k < cc; k++) trimCsvSpaces(cols[k]);

            int aid = 0, pid = 0, ts = 0;
            const char *pn = NULL, *cl = NULL, *dc = NULL, *dt = NULL, *st = "Onaylandı";
            if (cc >= 8) {
                aid = atoi(cols[0]); pid = atoi(cols[1]); pn = cols[2];
                cl = cols[3]; dc = cols[4]; dt = cols[5]; ts = atoi(cols[6]);
                st = (cols[7][0] != '\0') ? cols[7] : "Onaylandı";
            } else if (cc == 7) {
                aid = atoi(cols[0]); pid = atoi(cols[1]); pn = cols[2];
                cl = cols[3]; dc = cols[4]; dt = cols[5]; ts = atoi(cols[6]);
                st = "Onaylandı";
            } else if (cc == 6) {
                aid = atoi(cols[0]); pid = atoi(cols[1]);
                cl = cols[2]; dc = cols[3]; dt = cols[4]; ts = atoi(cols[5]);
                st = "Onaylandı";
            } else {
                skipped++;
                continue;
            }

            if (aid <= 0 || pid <= 0 || !*cl || !*dc || !*dt || ts <= 0 || ts > 2359 || (ts % 100) >= 60 || appCount >= MAX_RECORDS) {
                skipped++;
                continue;
            }

            char cleanClinic[80], cleanDoctor[64], cleanDate[16], cleanStatus[24];
            safeCopy(cleanClinic, sizeof cleanClinic, cl);
            safeCopy(cleanDoctor, sizeof cleanDoctor, dc);
            safeCopy(cleanDate, sizeof cleanDate, dt);
            safeCopy(cleanStatus, sizeof cleanStatus, (st && st[0]) ? st : "Onaylandı");
            if (!cleanStatus[0]) safeCopy(cleanStatus, sizeof cleanStatus, "Onaylandı");

            if (!searchAVL(patientRoot, pid)) {
                char fb[64];
                if (pn && *pn) safeCopy(fb, sizeof fb, pn);
                else snprintf(fb, sizeof fb, "Hasta %d", pid);
                wasm_add_patient(pid, fb, 30);
            }
            if (addAppointmentCore(aid, pid, 0, -1, cleanClinic, cleanDoctor, cleanDate, ts, cleanStatus, "poliklinik", 0) > 0) added++;
            else skipped++;
        }
    }
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"added\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, added);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"skipped\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, skipped);
    return japp(jsonBuffer, JSON_BUF_CAP, off, "}"), jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_export_json() {
    static char eb[JSON_BUF_CAP]; int off = 0;
    int first = 1;
    off = japp(eb, JSON_BUF_CAP, off, "{\"clinics\":"); off = japp(eb, JSON_BUF_CAP, off, wasm_get_clinics_full());
    off = japp(eb, JSON_BUF_CAP, off, ",\"patients\":[");
    {
        int pOff = 0; jsonBuffer[0] = '\0'; first = 1;
        inorderToJson(patientRoot, &first, &pOff);
        off = japp(eb, JSON_BUF_CAP, off, jsonBuffer);
    }
    off = japp(eb, JSON_BUF_CAP, off, "],\"appointments\":"); off = japp(eb, JSON_BUF_CAP, off, wasm_get_appointments_sorted());
    off = japp(eb, JSON_BUF_CAP, off, ",\"onlineApps\":[");
    for (int i = 0; i < onlineCount; i++) {
        if (i > 0) off = japp(eb, JSON_BUF_CAP, off, ",");
        off = appendOnlineJson(eb, JSON_BUF_CAP, off, &onlineApps[i]);
    }
    off = japp(eb, JSON_BUF_CAP, off, "],\"exams\":[");
    for (int i = 0; i < examCount; i++) {
        Examination *e = &exams[i];
        if (i > 0) off = japp(eb, JSON_BUF_CAP, off, ",");
        off = japp(eb, JSON_BUF_CAP, off, "{\"examId\":"); off = jappInt(eb, JSON_BUF_CAP, off, e->examId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"patientId\":"); off = jappInt(eb, JSON_BUF_CAP, off, e->patientId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"doctorId\":"); off = jappInt(eb, JSON_BUF_CAP, off, e->doctorId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"clinicId\":"); off = jappInt(eb, JSON_BUF_CAP, off, e->clinicId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"appointmentId\":"); off = jappInt(eb, JSON_BUF_CAP, off, e->appointmentId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"date\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, e->date);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"complaint\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, e->complaint);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"diagnosis\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, e->diagnosis);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"notes\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, e->notes);
        off = japp(eb, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(eb, JSON_BUF_CAP, off, "],\"prescriptions\":[");
    for (int i = 0; i < prescCount; i++) {
        Prescription *r = &prescs[i];
        if (i > 0) off = japp(eb, JSON_BUF_CAP, off, ",");
        off = japp(eb, JSON_BUF_CAP, off, "{\"prescId\":"); off = jappInt(eb, JSON_BUF_CAP, off, r->prescId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"examId\":"); off = jappInt(eb, JSON_BUF_CAP, off, r->examId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"patientId\":"); off = jappInt(eb, JSON_BUF_CAP, off, r->patientId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"doctorId\":"); off = jappInt(eb, JSON_BUF_CAP, off, r->doctorId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"date\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, r->date);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"medications\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, r->medications);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"dosage\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, r->dosage);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"notes\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, r->notes);
        off = japp(eb, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(eb, JSON_BUF_CAP, off, "],\"labTests\":[");
    for (int i = 0; i < labTestCount; i++) {
        LabTest *t = &labTests[i];
        if (i > 0) off = japp(eb, JSON_BUF_CAP, off, ",");
        off = japp(eb, JSON_BUF_CAP, off, "{\"testId\":"); off = jappInt(eb, JSON_BUF_CAP, off, t->testId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"patientId\":"); off = jappInt(eb, JSON_BUF_CAP, off, t->patientId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"doctorId\":"); off = jappInt(eb, JSON_BUF_CAP, off, t->doctorId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"clinicId\":"); off = jappInt(eb, JSON_BUF_CAP, off, t->clinicId);
        off = japp(eb, JSON_BUF_CAP, off, ",\"date\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->date);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"category\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->category);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"title\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->title);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"resultValue\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->resultValue);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"referenceRange\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->referenceRange);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"summary\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->summary);
        off = japp(eb, JSON_BUF_CAP, off, "\",\"status\":\""); off = jappEsc(eb, JSON_BUF_CAP, off, t->status);
        off = japp(eb, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(eb, JSON_BUF_CAP, off, "]}");
    return eb;
}

/* ===================== Oturum, TC, Saatler, Tarihler, Rehber ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_session_set(const char *role, const char *email, const char *name, const char *doctor, double ttlSec) {
    if (ttlSec <= 0) { sesActive = 0; return 0; }
    sesActive = 1;
    sesExp = (double)time(NULL) + ttlSec;
    safeCopy(sesRole, sizeof sesRole, role);
    safeCopy(sesEmail, sizeof sesEmail, email);
    safeCopy(sesName, sizeof sesName, name);
    safeCopy(sesDoc, sizeof sesDoc, doctor);
    resolveSessionBindings();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_session_get() {
    if (!isSessionValid()) return "null";
    char r[140], e[200], n[200], d[200];
    jsonCopy(r, sizeof r, sesRole); jsonCopy(e, sizeof e, sesEmail);
    jsonCopy(n, sizeof n, sesName); jsonCopy(d, sizeof d, sesDoc);
    snprintf(sesBuf, sizeof sesBuf, "{\"role\":\"%s\",\"email\":\"%s\",\"name\":\"%s\",\"doctorName\":\"%s\",\"docId\":%d,\"patientId\":%d,\"clinicId\":%d,\"remaining\":%d}",
             r, e, n, d, sesDocId, sesPatientId, sesClinicId, (int)(sesExp - (double)time(NULL)));
    return sesBuf;
}

EMSCRIPTEN_KEEPALIVE
int wasm_session_clear() {
    sesActive = 0; sesExp = 0; sesDocId = 0; sesPatientId = 0; sesClinicId = -1;
    sesRole[0] = sesEmail[0] = sesName[0] = sesDoc[0] = '\0';
    return 1;
}

#define MAX_TCMAP 400
typedef struct { char tc[12]; int id; } TcEntry;
static TcEntry tcEntries[MAX_TCMAP];
static int tcCount = 0;

EMSCRIPTEN_KEEPALIVE
int wasm_tc_register(const char *tc, int id) {
    if (!tc || !*tc || id <= 0) return id;
    for (int i = 0; i < tcCount; i++) if (strcmp(tcEntries[i].tc, tc) == 0) { tcEntries[i].id = id; return id; }
    if (tcCount < MAX_TCMAP) { safeCopy(tcEntries[tcCount].tc, sizeof tcEntries[tcCount].tc, tc); tcEntries[tcCount].id = id; tcCount++; }
    return id;
}

EMSCRIPTEN_KEEPALIVE
int wasm_tc_to_id(const char *tc) {
    if (!tc) tc = "";
    if (isRoleUser() && sesPatientId > 0) {
        if (tc[0]) wasm_tc_register(tc, sesPatientId);
        return sesPatientId;
    }
    Patient *byTc = searchAVLByTc(patientRoot, tc);
    if (byTc) return byTc->id;
    for (int i = 0; i < tcCount; i++) if (strcmp(tcEntries[i].tc, tc) == 0) return tcEntries[i].id;
    uint32_t h = 2166136261u;
    for (int i = 0; tc[i]; i++) { h ^= (unsigned char)tc[i]; h *= 16777619u; }
    int id = (int)(h % 2000000000u) + 1000;
    if (tcCount < MAX_TCMAP) { safeCopy(tcEntries[tcCount].tc, sizeof tcEntries[tcCount].tc, tc); tcEntries[tcCount].id = id; tcCount++; }
    return id;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_id_to_tc(int id) {
    Patient *p = searchAVL(patientRoot, id);
    if (p && p->tc[0]) return p->tc;
    for (int i = 0; i < tcCount; i++) if (tcEntries[i].id == id) return tcEntries[i].tc;
    return "";
}

static const int SLOT_VALS[23] = {830,850,900,920,940,1000,1020,1040,1100,1120,1140,1300,1320,1340,1400,1420,1440,1500,1520,1540,1600,1620,1640};
static char slotBuf[256], fmtBuf[8];
EMSCRIPTEN_KEEPALIVE const char* wasm_get_slots() { int off = 0; off = japp(slotBuf, sizeof slotBuf, off, "["); for (int i = 0; i < 23; i++) { if (i) off = japp(slotBuf, sizeof slotBuf, off, ","); off = jappInt(slotBuf, sizeof slotBuf, off, SLOT_VALS[i]); } return japp(slotBuf, sizeof slotBuf, off, "]"), slotBuf; }
EMSCRIPTEN_KEEPALIVE const char* wasm_format_slot(int v) { snprintf(fmtBuf, sizeof fmtBuf, "%02d:%02d", v / 100, v % 100); return fmtBuf; }

static void civilFromDays(long long z, int *y, int *m, int *d) {
    z += 719468; long long era = (z >= 0 ? z : z - 146096) / 146097; unsigned doe = (unsigned)(z - era * 146097);
    unsigned yoe = (doe - doe/1460 + doe/36524 - doe/146096) / 365; long long yy = (long long)yoe + era * 400;
    unsigned doy = doe - (365*yoe + yoe/4 - yoe/100); unsigned mp = (5*doy + 2) / 153;
    unsigned dd = doy - (153*mp + 2)/5 + 1; unsigned mm = mp + (mp < 10 ? 3 : (unsigned)-9);
    *y = (int)(yy + (mm <= 2)); *m = (int)mm; *d = (int)dd;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_dates(int mode) {
    static char dateBuf[2048];
    const char *full[7] = {"Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"};
    const char *shrt[7] = {"Paz","Pzt","Sal","Çar","Per","Cum","Cmt"};
    const char **dn = (mode == 0) ? full : shrt;
    long long days = ((long long)time(NULL) + 3 * 3600) / 86400;
    int off = 0; off = japp(dateBuf, sizeof dateBuf, off, "[");
    for (int i = 0; i < 15; i++) {
        long long z = days + i; int y, m, d; civilFromDays(z, &y, &m, &d);
        int dow = (int)(((z + 4) % 7 + 7) % 7);
        char it[160]; snprintf(it, sizeof it, "%s{\"iso\":\"%04d-%02d-%02d\",\"tr\":\"%02d/%02d/%04d\",\"day\":\"%s\"}", i ? "," : "", y, m, d, d, m, y, dn[dow]);
        off = japp(dateBuf, sizeof dateBuf, off, it);
    }
    return japp(dateBuf, sizeof dateBuf, off, "]"), dateBuf;
}

typedef struct { int id; const char* name; const char* block; const char* floor; const char* note; int x, y; } LocDef;
static const LocDef LOC_DEFS[7] = {
    {0,"Ana Giriş","A Blok","Zemin","Danışma",90,265}, {1,"Acil Servis","A Blok","Zemin","7/24 acil",90,100},
    {2,"Dahiliye","A Blok","1. Kat","A-1",230,175}, {3,"MR / BT","B Blok","Bodrum","Radyoloji",340,275},
    {4,"Çocuk","B Blok","1. Kat","B-1",360,110}, {5,"Ortopedi","B Blok","2. Kat","Asansör B",480,220},
    {6,"Cerrahi","C Blok","2. Kat","C-2",560,95}
};
static const int EDGE_DEFS[11][3] = {{0,1,65},{0,2,45},{0,3,95},{1,2,55},{1,4,110},{2,3,70},{2,4,60},{3,5,85},{4,5,50},{4,6,90},{5,6,55}};
EMSCRIPTEN_KEEPALIVE const char* wasm_get_locations() { static char b[1600]; int off = 0; off = japp(b, sizeof b, off, "["); for (int i = 0; i < 7; i++) { char it[256]; snprintf(it, sizeof it, "%s{\"id\":%d,\"name\":\"%s\",\"block\":\"%s\",\"floor\":\"%s\",\"note\":\"%s\",\"x\":%d,\"y\":%d}", i?",":"", LOC_DEFS[i].id, LOC_DEFS[i].name, LOC_DEFS[i].block, LOC_DEFS[i].floor, LOC_DEFS[i].note, LOC_DEFS[i].x, LOC_DEFS[i].y); off = japp(b, sizeof b, off, it); } return japp(b, sizeof b, off, "]"), b; }
EMSCRIPTEN_KEEPALIVE const char* wasm_get_edges() { static char b[512]; int off = 0; off = japp(b, sizeof b, off, "["); for (int i = 0; i < 11; i++) { char it[32]; snprintf(it, sizeof it, "%s[%d,%d,%d]", i?",":"", EDGE_DEFS[i][0], EDGE_DEFS[i][1], EDGE_DEFS[i][2]); off = japp(b, sizeof b, off, it); } return japp(b, sizeof b, off, "]"), b; }

static char faqBuf[16384], descBuf[400];
EMSCRIPTEN_KEEPALIVE const char* wasm_get_clinic_desc(int idx) {
    if (idx < 0 || idx >= clinicCount || !clinicUnits[idx].active) idx = 0;
    safeCopy(descBuf, sizeof descBuf, clinicUnits[idx].desc);
    return descBuf;
}
EMSCRIPTEN_KEEPALIVE const char* wasm_get_clinic_faq(int idx) {
    if (idx < 0 || idx >= clinicCount || !clinicUnits[idx].active) idx = 0;
    const char *name = clinicUnits[idx].name, *desc = clinicUnits[idx].desc;
    char q[7][200], b[7][900];
    snprintf(q[0], 200, "%s Nedir?", name); snprintf(q[1], 200, "%s Neye Bakar?", name);
    snprintf(q[2], 200, "%s Hastalıkları Nelerdir?", name); snprintf(q[3], 200, "%s Belirtileri Nelerdir?", name);
    snprintf(q[4], 200, "%s Tanı ve Testler Nelerdir?", name); snprintf(q[5], 200, "%s Tedavi Yöntemleri", name);
    snprintf(q[6], 200, "%s Sonrası Takip", name);
    snprintf(b[0], 900, "%s, %s Medeniyet Sağlık kampüsünde güncel tıbbi kılavuzlara uygun yapılandırılmıştır.", name, desc);
    strcpy(b[1], "Birimimiz klinik muayene, tetkik koordinasyonu ve düzenli kontrol süreçlerini yürütür.");
    snprintf(b[2], 900, "%s kapsamında doğumsal, edinsel, enflamatuvar, metabolik ve dejeneratif tablolar ele alınır.", name);
    snprintf(b[3], 900, "Uzayan ağrı, fonksiyon kısıtlılığı veya laboratuvar sapmaları %s değerlendirmesi gerektirir.", name);
    strcpy(b[4], "Tanı süreci fizik muayene, laboratuvar ve görüntüleme ile ilerler.");
    strcpy(b[5], "Tedavi planı medikal, yaşam tarzı veya cerrahi seçeneklerle oluşturulur.");
    strcpy(b[6], "İşlem sonrası düzenli kontrol randevularıyla takip edilir.");
    int off = 0, cap = (int)sizeof faqBuf; off = japp(faqBuf, cap, off, "[");
    for (int i = 0; i < 7; i++) {
        char h[48], eq[700], eb[1100];
        snprintf(h, sizeof h, "%s{\"id\":\"faq-%d\",\"num\":\"0%d\",\"q\":\"", i ? "," : "", i + 1, i + 1);
        jsonCopy(eq, sizeof eq, q[i]); jsonCopy(eb, sizeof eb, b[i]);
        off = japp(faqBuf, cap, off, h); off = japp(faqBuf, cap, off, eq);
        off = japp(faqBuf, cap, off, "\",\"p\":[\""); off = japp(faqBuf, cap, off, eb); off = japp(faqBuf, cap, off, "\"]}");
    }
    return japp(faqBuf, cap, off, "]"), faqBuf;
}
EMSCRIPTEN_KEEPALIVE const char* wasm_get_featured_clinics() {
    static const int idxs[8] = {0,6,13,15,17,18,4,11};
    static const char *imgs[8] = {"img/images.jpeg","img/images-1.jpeg","img/images-2.jpeg","img/images.webp","img/images-3.jpeg","img/images-4.jpeg","img/cocuk-cerrahisi-5db5605d137bf.jpg","img/images-5.jpeg"};
    static char fb[1200]; int off = 0; off = japp(fb, sizeof fb, off, "[");
    for (int i = 0; i < 8; i++) { char it[256]; snprintf(it, sizeof it, "%s{\"idx\":%d,\"img\":\"%s\"}", i?",":"", idxs[i], imgs[i]); off = japp(fb, sizeof fb, off, it); }
    return japp(fb, sizeof fb, off, "]"), fb;
}

static int randSeeded = 0; static char saltBuf[33];
EMSCRIPTEN_KEEPALIVE const char* wasm_random_salt() {
    if (!randSeeded) { srand((unsigned)((uint32_t)time(NULL) ^ ((uint32_t)clock() * 2654435761u))); randSeeded = 1; }
    for (int i = 0; i < 32; i++) { int r = rand() & 15; saltBuf[i] = (char)(r < 10 ? '0' + r : 'a' + r - 10); }
    saltBuf[32] = '\0'; return saltBuf;
}

/* ===================== Yonetici Genel Ozet & Sistem Istatistikleri ===================== */

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_admin_overview() {
    if (!isRoleAdmin()) return "{}";
    int activeClinics = 0;
    for (int i = 0; i < clinicCount; i++) if (clinicUnits[i].active) activeClinics++;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countAVL(patientRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"doctorCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctorCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinicCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, activeClinics);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"appointmentCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"onlineCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, onlineCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"examCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, examCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"prescCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, prescCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"labTestCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, labTestCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"waitingCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.count);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"triageCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, triageHeap.size);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_ds_stats() {
    int activeClinics = 0; for (int i = 0; i < clinicCount; i++) if (clinicUnits[i].active) activeClinics++;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"avlCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countAVL(patientRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlHeight\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, height(patientRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientTrieNodes\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countTrieNodes(trieRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"catalogTrieNodes\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countCatalogTrieNodes(catalogTrieRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"appointmentCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"onlineCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, onlineCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"examCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, examCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"prescCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, prescCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"labTestCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, labTestCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"undoDepth\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, undoStack.top + 1);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"redoDepth\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, redoStack.top + 1);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"fifoQueueCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.count);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"minHeapCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, triageHeap.size);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"graphNodes\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, MAX_NODES);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"graphEdges\":11,\"doctorCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctorCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinicCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, activeClinics);
    return japp(jsonBuffer, JSON_BUF_CAP, off, "}"), jsonBuffer;
}

static void benchMergeInts(int *arr, int *tmp, int l, int m, int r){int i=l,j=m+1,k=l;while(i<=m&&j<=r)tmp[k++]=(arr[i]<=arr[j])?arr[i++]:arr[j++];while(i<=m)tmp[k++]=arr[i++];while(j<=r)tmp[k++]=arr[j++];for(int x=l;x<=r;x++)arr[x]=tmp[x];}
static void benchMergeSortInts(int *arr, int *tmp, int l, int r){if(l<r){int m=l+(r-l)/2;benchMergeSortInts(arr,tmp,l,m);benchMergeSortInts(arr,tmp,m+1,r);benchMergeInts(arr,tmp,l,m,r);}}
static int benchBinarySearchInt(const int *arr, int n, int target){int l=0,r=n-1;while(l<=r){int m=l+(r-l)/2;if(arr[m]==target)return m;if(arr[m]<target)l=m+1;else r=m-1;}return -1;}

EMSCRIPTEN_KEEPALIVE
const char* wasm_run_benchmarks(int n) {
    if (n < 100) n = 100; if (n > 2000) n = 2000;
    double sc = 1000.0 / (double)CLOCKS_PER_SEC;
    Patient *tr = NULL; clock_t t0 = clock();
    for (int i = 0; i < n; i++) tr = insertAVL(tr, ((i * 7919) % (n * 4)) + 1, "T", 30);
    double avlIns = (double)(clock() - t0) * sc; int avlH = height(tr);
    volatile int f = 0; t0 = clock(); for (int i = 0; i < n; i++) if (searchAVL(tr, ((i * 7919) % (n * 4)) + 1)) f++; double avlSrch = (double)(clock() - t0) * sc;
    t0 = clock(); for (int i = 0; i < n; i++) tr = deleteAVL(tr, ((i * 7919) % (n * 4)) + 1); double avlDel = (double)(clock() - t0) * sc; freeAVL(tr);
    TrieNode *tt = createTrieNode(); char b[32]; t0 = clock(); for (int i = 0; i < n; i++) { snprintf(b, sizeof b, "h %c%d", 'a' + (i % 26), i); trieInsert(tt, b, i + 1); } double trIns = (double)(clock() - t0) * sc;
    t0 = clock(); for (int i = 0; i < n; i++) { TrieNode *c = tt; const char *q = "h a"; for (int k = 0; q[k] && c; k++) { int ix = charToIdx(q[k]); c = ix >= 0 ? c->children[ix] : NULL; } if (c) f++; } double trSrch = (double)(clock() - t0) * sc; freeTrie(tt);
    Doctor *da = malloc(sizeof(Doctor) * (size_t)n); int *ma = malloc(sizeof(int) * (size_t)n), *mt = malloc(sizeof(int) * (size_t)n);
    for (int i = 0; i < n; i++) { da[i].docId = i + 1; da[i].clinicIndex = i % 21; da[i].seniority = (i * 37 + 13) % 40; da[i].phone[0] = '\0'; snprintf(da[i].name, 64, "Dr %d", i); ma[i] = (i * 104729) % (n * 10); }
    t0 = clock(); quickSortDoctors(da, 0, n - 1); double qMs = (double)(clock() - t0) * sc;
    t0 = clock(); benchMergeSortInts(ma, mt, 0, n - 1); double mMs = (double)(clock() - t0) * sc;
    t0 = clock(); for (int i = 0; i < n; i++) if (benchBinarySearchInt(ma, n, ma[i]) >= 0) f++; double bMs = (double)(clock() - t0) * sc;
    free(da); free(ma); free(mt);
    static Stack bs; static Queue bq; static MinHeap bh; int cap = n < MAX_RECORDS ? n : MAX_RECORDS;
    t0 = clock(); initStack(&bs); Action a; memset(&a, 0, sizeof a); safeCopy(a.type, sizeof a.type, "ADD"); a.app.appId = 1;
    for (int i = 0; i < cap; i++) push(&bs, a); for (int i = 0; i < cap; i++) pop(&bs); double sMs = (double)(clock() - t0) * sc;
    t0 = clock(); initQueue(&bq); QueueItem qi = {1,"H","K",1,0}; for (int i = 0; i < cap; i++) enqueue(&bq, qi); for (int i = 0; i < cap; i++) dequeue(&bq, &qi); double qkMs = (double)(clock() - t0) * sc;
    t0 = clock(); initMinHeap(&bh); for (int i = 0; i < cap; i++) { qi.priority = 1 + (i % 5); qi.seq = 0; heapPush(&bh, qi); } for (int i = 0; i < cap; i++) heapPop(&bh, &qi); double hMs = (double)(clock() - t0) * sc;
    t0 = clock(); for (int i = 0; i < 1000; i++) wasm_shortest_path_dijkstra(0, 6); double dMs = (double)(clock() - t0) * sc;
    t0 = clock(); for (int i = 0; i < 1000; i++) wasm_shortest_path_bfs(0, 6); double bfMs = (double)(clock() - t0) * sc; (void)f;
    int off = 0; off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"n\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, n);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlHeight\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, avlH);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlInsertMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, avlIns);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlSearchMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, avlSrch);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlDeleteMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, avlDel);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"trieInsertMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, trIns);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"trieSearchMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, trSrch);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"quickSortMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, qMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"mergeSortMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, mMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"binarySearchMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, bMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"stackOpsMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, sMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"queueOpsMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, qkMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"minHeapOpsMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, hMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"dijkstra1000Ms\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, dMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"bfs1000Ms\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, bfMs);
    return japp(jsonBuffer, JSON_BUF_CAP, off, "}"), jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_run_edge_tests() {
    int passed = 0;
    Stack ts; initStack(&ts); int c1 = !strcmp(pop(&ts).type, "NONE"); if (c1) passed++;
    Queue tq; initQueue(&tq); QueueItem dm; int c2 = !dequeue(&tq, &dm); if (c2) passed++;
    MinHeap th; initMinHeap(&th); QueueItem a1={1,"A","K",3,0},a2={2,"B","K",1,0},a3={3,"C","K",2,0};
    heapPush(&th,a1); heapPush(&th,a2); heapPush(&th,a3); QueueItem o1,o2,o3; heapPop(&th,&o1); heapPop(&th,&o2); heapPop(&th,&o3);
    int c3 = (o1.priority==1 && o2.priority==2 && o3.priority==3); if (c3) passed++;
    Patient *tr = NULL; for (int i = 1; i <= 15; i++) tr = insertAVL(tr, i, "P", 20); tr = deleteAVL(tr, 999);
    int c4 = (height(tr) <= 5 && countAVL(tr) == 15); freeAVL(tr); if (c4) passed++;
    char n1[64], n2[64]; normalizeTurkishAscii("Çağrı Şahin", n1, sizeof n1); normalizeTurkishAscii("cagri sahin", n2, sizeof n2);
    int c5 = !strcmp(n1, n2); if (c5) passed++;
    int c6 = strstr(wasm_shortest_path_dijkstra(-1, 99), "\"distance\":-1") != NULL; if (c6) passed++;
    int off = 0; off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"passed\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, passed);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"total\":6,\"cases\":[");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, c1 ? "{\"name\":\"Bos Stack Pop\",\"ok\":true}," : "{\"name\":\"Bos Stack Pop\",\"ok\":false},");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, c2 ? "{\"name\":\"Bos Queue Dequeue\",\"ok\":true}," : "{\"name\":\"Bos Queue Dequeue\",\"ok\":false},");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, c3 ? "{\"name\":\"Min-Heap Oncelik\",\"ok\":true}," : "{\"name\":\"Min-Heap Oncelik\",\"ok\":false},");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, c4 ? "{\"name\":\"AVL Denge\",\"ok\":true}," : "{\"name\":\"AVL Denge\",\"ok\":false},");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, c5 ? "{\"name\":\"Turkce Trie\",\"ok\":true}," : "{\"name\":\"Turkce Trie\",\"ok\":false},");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, c6 ? "{\"name\":\"Gecersiz Graf\",\"ok\":true}" : "{\"name\":\"Gecersiz Graf\",\"ok\":false}");
    return japp(jsonBuffer, JSON_BUF_CAP, off, "]}"), jsonBuffer;
}

/* ===================== Doktora Ozel Calisma Takvimi & Rol Kontrolu ===================== */

static unsigned int doc_rng_next(unsigned int *state) { *state = (*state * 1664525u) + 1013904223u; return *state; }
static void doc_fill_range(int *dst, int *count, int start_hhmm, int end_hhmm, int step_min, unsigned int *rng) {
    *count = 0; int cur = (start_hhmm/100)*60 + (start_hhmm%100), end = (end_hhmm/100)*60 + (end_hhmm%100);
    while (cur <= end && *count < MAX_DOC_SLOTS) { if ((doc_rng_next(rng) % 6u) != 0u) dst[(*count)++] = (cur/60)*100 + (cur%60); cur += step_min; }
}
static DocSchedule* get_or_create_doc_schedule(int docId, int clinicIdx) {
    for (int i = 0; i < docScheduleCount; i++) if (docSchedules[i].docId == docId) return &docSchedules[i];
    if (docScheduleCount >= MAX_DOCTORS) return NULL;
    DocSchedule *s = &docSchedules[docScheduleCount++]; memset(s, 0, sizeof(*s)); s->docId = docId; s->offDays[0] = 1;
    unsigned int rng = (unsigned int)(docId * 2654435761u) ^ ((unsigned int)(clinicIdx + 1) * 977u);
    int profile = (int)(doc_rng_next(&rng) % 4u);
    if (profile == 0) { doc_fill_range(s->morningSlots, &s->morningCount, 900, 1200, 30, &rng); s->offDays[6] = 1; }
    else if (profile == 1) { doc_fill_range(s->afternoonSlots, &s->afternoonCount, 1300, 1630, 30, &rng); }
    else if (profile == 2) { doc_fill_range(s->morningSlots, &s->morningCount, 1000, 1130, 30, &rng); doc_fill_range(s->afternoonSlots, &s->afternoonCount, 1200, 1400, 30, &rng); s->offDays[3] = 1; }
    else { int mS = (doc_rng_next(&rng)%2u)?830:930, aE = (doc_rng_next(&rng)%2u)?1530:1630; doc_fill_range(s->morningSlots, &s->morningCount, mS, 1130, 30, &rng); doc_fill_range(s->afternoonSlots, &s->afternoonCount, 1330, aE, 30, &rng); }
    s->seeded = 1; return s;
}

EMSCRIPTEN_KEEPALIVE
int wasm_set_doctor_schedule_csv(int docId, const char *morningCsv, const char *afternoonCsv, const char *offMask) {
    if (isSessionValid() && !isRoleAdmin() && !(isRoleDoctor() && sesDocId == docId)) return -1;
    int di = findDoctorIndexById(docId), clinicIdx = (di >= 0) ? doctors[di].clinicIndex : 0;
    DocSchedule *s = get_or_create_doc_schedule(docId, clinicIdx); if (!s) return 0;
    s->morningCount = 0;
    if (morningCsv && *morningCsv) { char t[256]; safeCopy(t, sizeof t, morningCsv); for (char *k = strtok(t, ","); k && s->morningCount < MAX_DOC_SLOTS; k = strtok(NULL, ",")) { int v = atoi(k); if (v > 0) s->morningSlots[s->morningCount++] = v; } }
    s->afternoonCount = 0;
    if (afternoonCsv && *afternoonCsv) { char t[256]; safeCopy(t, sizeof t, afternoonCsv); for (char *k = strtok(t, ","); k && s->afternoonCount < MAX_DOC_SLOTS; k = strtok(NULL, ",")) { int v = atoi(k); if (v > 0) s->afternoonSlots[s->afternoonCount++] = v; } }
    for (int i = 0; i < 7; i++) s->offDays[i] = (offMask && offMask[i] == '1') ? 1 : 0;
    s->offDays[0] = 1; s->seeded = 1; return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctor_schedule_json(const char *doctorName, const char *dateISO, int dayOfWeek) {
    int docId = findDoctorIdByName(doctorName);
    int di = findDoctorIndexById(docId), clinicIdx = (di >= 0) ? doctors[di].clinicIndex : 0;
    DocSchedule *s = docId ? get_or_create_doc_schedule(docId, clinicIdx) : NULL;
    if (!s) return "{\"off\":1,\"morning\":[],\"afternoon\":[]}";
    int isOff = (dayOfWeek >= 0 && dayOfWeek < 7) ? s->offDays[dayOfWeek] : 0, off = 0, first = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"docId\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, docId);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"off\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, isOff);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"morning\":[");
    for (int i = 0; i < s->morningCount && !isOff; i++) {
        char hhmm[8]; snprintf(hhmm, sizeof hhmm, "%02d:%02d", s->morningSlots[i]/100, s->morningSlots[i]%100);
        int bk = slotBookedInternal(doctorName, dateISO ? dateISO : "", hhmm);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"slot\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, s->morningSlots[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"hhmm\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, hhmm);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"booked\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, bk);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "],\"afternoon\":["); first = 1;
    for (int i = 0; i < s->afternoonCount && !isOff; i++) {
        char hhmm[8]; snprintf(hhmm, sizeof hhmm, "%02d:%02d", s->afternoonSlots[i]/100, s->afternoonSlots[i]%100);
        int bk = slotBookedInternal(doctorName, dateISO ? dateISO : "", hhmm);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"slot\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, s->afternoonSlots[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"hhmm\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, hhmm);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"booked\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, bk);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    return japp(jsonBuffer, JSON_BUF_CAP, off, "]}"), jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_login_role_conflict(const char *expectedRole, const char *email) {
    if (!expectedRole || !email || !email[0]) return 1;
    int isAdm = (adminAcc.exists && strEqCI(adminAcc.email, email)), isDoc = 0, isUsr = 0;
    for (int i = 0; i < docAuthCount; i++) if (strEqCI(docAuths[i].email, email)) { isDoc = 1; break; }
    for (int i = 0; i < accountCount; i++) if (strEqCI(accounts[i].email, email)) { isUsr = 1; break; }
    if (!strcmp(expectedRole, "register") && (isDoc || isAdm)) return 1;
    if (!strcmp(expectedRole, "user") && isDoc) return 1;
    if (!strcmp(expectedRole, "doctor") && (isAdm || isUsr)) return 1;
    if (!strcmp(expectedRole, "admin") && (isDoc || isUsr)) return 1;
    return 0;
}

/* ===================== Tibbi Birimler: Turkce Alfabetik Siralama & Filtreleme ===================== */

static const char *TR_ALPHABET[28] = {
    "A","B","C","Ç","D","E","F","G","H","I","İ","J","K","L",
    "M","N","O","Ö","P","R","S","Ş","T","U","Ü","V","Y","Z"
};

static int decode_tr_rank(const char *s, int *advance) {
    unsigned char c = (unsigned char)s[0];
    if (c == '\0') { if (advance) *advance = 0; return -1; }
    if (c < 128) {
        if (advance) *advance = 1;
        switch (c) {
            case 'A': case 'a': return 0; case 'B': case 'b': return 1; case 'C': case 'c': return 2;
            case 'D': case 'd': return 4; case 'E': case 'e': return 5; case 'F': case 'f': return 6;
            case 'G': case 'g': return 7; case 'H': case 'h': return 9; case 'I': return 10; case 'i': return 11;
            case 'J': case 'j': return 12; case 'K': case 'k': return 13; case 'L': case 'l': return 14;
            case 'M': case 'm': return 15; case 'N': case 'n': return 16; case 'O': case 'o': return 17;
            case 'P': case 'p': return 19; case 'R': case 'r': return 20; case 'S': case 's': return 21;
            case 'T': case 't': return 23; case 'U': case 'u': return 24; case 'V': case 'v': return 26;
            case 'Y': case 'y': return 27; case 'Z': case 'z': return 28; default: return 100 + (int)c;
        }
    }
    if ((c == 0xC3 || c == 0xC4 || c == 0xC5) && s[1] != '\0') {
        unsigned char c2 = (unsigned char)s[1]; if (advance) *advance = 2;
        if (c == 0xC3) { if (c2==0x87||c2==0xA7) return 3; if (c2==0x96||c2==0xB6) return 18; if (c2==0x9C||c2==0xBC) return 25; }
        else if (c == 0xC4) { if (c2==0x9E||c2==0x9F) return 8; if (c2==0xB1) return 10; if (c2==0xB0) return 11; }
        else if (c == 0xC5) { if (c2==0x9E||c2==0x9F) return 22; }
        return 200 + (int)c;
    }
    if (advance) *advance = 1;
    return 200 + (int)c;
}

static int tr_str_cmp(const char *a, const char *b) {
    int ia = 0, ib = 0;
    while (a[ia] && b[ib]) {
        int advA = 1, advB = 1;
        int ra = decode_tr_rank(a + ia, &advA), rb = decode_tr_rank(b + ib, &advB);
        if (ra != rb) return ra - rb;
        ia += advA; ib += advB;
    }
    if (!a[ia] && !b[ib]) return 0;
    return !a[ia] ? -1 : 1;
}

static int clinic_initial_alpha_idx(const char *name) {
    if (!name || !name[0]) return -1;
    int adv = 0, rank = decode_tr_rank(name, &adv);
    if (rank < 0 || rank > 28 || rank == 8) return -1;
    return (rank > 8) ? (rank - 1) : rank;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinic_alphabet_json() {
    int counts[28] = {0};
    for (int i = 0; i < clinicCount; i++) {
        if (!clinicUnits[i].active) continue;
        int ai = clinic_initial_alpha_idx(clinicUnits[i].name);
        if (ai >= 0 && ai < 28) counts[ai]++;
    }
    int off = 0; off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < 28; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"letter\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, TR_ALPHABET[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"count\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, counts[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    return japp(jsonBuffer, JSON_BUF_CAP, off, "]"), jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinics_grouped_json(const char *letterFilter) {
    int filterIdx = -1;
    if (letterFilter && letterFilter[0] && strcmp(letterFilter, "ALL") != 0) filterIdx = clinic_initial_alpha_idx(letterFilter);
    int off = 0, firstGroup = 1;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int a = 0; a < 28; a++) {
        if (filterIdx >= 0 && a != filterIdx) continue;
        int idxs[MAX_CLINICS_CAP], cnt = 0;
        for (int i = 0; i < clinicCount; i++) {
            if (clinicUnits[i].active && clinic_initial_alpha_idx(clinicUnits[i].name) == a) idxs[cnt++] = i;
        }
        if (cnt == 0) continue;
        for (int i = 1; i < cnt; i++) {
            int key = idxs[i], j = i - 1;
            while (j >= 0 && tr_str_cmp(clinicUnits[idxs[j]].name, clinicUnits[key].name) > 0) { idxs[j + 1] = idxs[j]; j--; }
            idxs[j + 1] = key;
        }
        if (!firstGroup) off = japp(jsonBuffer, JSON_BUF_CAP, off, ","); firstGroup = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"letter\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, TR_ALPHABET[a]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"items\":[");
        for (int i = 0; i < cnt; i++) {
            if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"idx\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, idxs[i]);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\""); off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinicUnits[idxs[i]].name);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
        }
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "]}");
    }
    return japp(jsonBuffer, JSON_BUF_CAP, off, "]"), jsonBuffer;
}