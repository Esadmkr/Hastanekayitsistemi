#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <stdint.h>
#include <time.h>
#include <emscripten.h>

#define MAX_RECORDS 256
#define MAX_CLINICS 21
#define MAX_DOCTORS 120
#define MAX_DOC_AUTH 150
#define MAX_DOC_SLOTS 32
#define PBKDF2_ITER 120000
#define MAX_NODES 7
#define INF 1000000000
#define ALPHABET_SIZE 27
#define JSON_BUF_CAP 131072

/* ===================== Veri Yapilari ===================== */

typedef struct Patient {
    int id;
    char name[64];
    int age;
    struct Patient *left;
    struct Patient *right;
    int height;
} Patient;

typedef struct Appointment {
    int appId;
    int patientId;
    char clinic[80];
    char doctor[64];
    char date[16];
    int timeSlot;
} Appointment;

typedef struct Doctor {
    int docId;
    int clinicIndex;
    char name[64];
    int seniority;
} Doctor;

typedef struct Action {
    char type[16];
    Appointment app;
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
    int kind;   /* 1 = clinic, 2 = doctor */
    int refId;  /* clinicIndex veya docId */
    struct CatEntry *next;
} CatEntry;

typedef struct CatalogTrieNode {
    struct CatalogTrieNode *children[ALPHABET_SIZE];
    CatEntry *entries;
} CatalogTrieNode;

typedef struct OnlineApp {
    int appId;
    char clinic[80];
    char doctor[64];
    char dateISO[12];
    char day[44];
    char time[8];
    char patientName[64];
    char tc[16];
} OnlineApp;

typedef struct UserAccount {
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
    int offDays[7]; /* 0:Pazar .. 6:Cumartesi */
} DocSchedule;

/* ===================== Global Durum ===================== */

Patient *patientRoot = NULL;
Appointment appointments[MAX_RECORDS];
int appCount = 0;

/* MergeSort icin yigin (stack) tasmasi onleyen statik tamponlar */
static Appointment mergeL[MAX_RECORDS];
static Appointment mergeR[MAX_RECORDS];

Stack undoStack;
Stack redoStack;
Queue waitingQueue;
MinHeap triageHeap;
TrieNode *trieRoot = NULL;
CatalogTrieNode *catalogTrieRoot = NULL;

char jsonBuffer[JSON_BUF_CAP];

OnlineApp onlineApps[MAX_RECORDS];
int onlineCount = 0;

UserAccount accounts[MAX_RECORDS];
int accountCount = 0;

AdminAccount adminAcc = {0, "", "", ""};

DocAuth docAuths[MAX_DOC_AUTH];
int docAuthCount = 0;

static DocSchedule docSchedules[MAX_DOCTORS];
static int docScheduleCount = 0;

const char *clinics[MAX_CLINICS] = {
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

Doctor doctors[MAX_DOCTORS] = {
    {101,0,"Dt. Selin Aydin",6},{102,0,"Prof. Dr. Kerem Yildiz",18},
    {103,1,"Uzm. Dr. Burak Kaya",9},{104,1,"Doc. Dr. Deniz Arslan",15},
    {105,2,"Dyt. Elif Celik",4},{106,2,"Uzm. Dyt. Mert Ozturk",11},
    {107,3,"Op. Dr. Hakan Demir",8},{108,3,"Prof. Dr. Ahmet Yilmaz",24},{109,3,"Doc. Dr. Ece Sahin",16},
    {110,4,"Op. Dr. Emre Koc",10},{111,4,"Prof. Dr. Zeynep Aksoy",21},
    {112,5,"Uzm. Dr. Ayse Kurt",7},{113,5,"Prof. Dr. Mustafa Ozkan",22},{114,5,"Doc. Dr. Gizem Yilmaz",13},
    {115,6,"Uzm. Dr. Ali Vural",5},{116,6,"Prof. Dr. Fatma Karahan",20},{117,6,"Doc. Dr. Onur Tas",14},
    {118,7,"Uzm. Dr. Ceren Bulut",6},{119,7,"Doc. Dr. Serkan Dogan",15},
    {120,8,"Uzm. Dr. Tuba Erdem",8},{121,8,"Prof. Dr. Ismail Keskin",19},
    {122,9,"Uzm. Dr. Melis Acar",7},{123,9,"Prof. Dr. Kemal Polat",23},
    {124,10,"Uzm. Dr. Sinan Cetin",9},{125,10,"Doc. Dr. Pinar Yavuz",14},
    {126,11,"Op. Dr. Volkan Tekin",11},{127,11,"Prof. Dr. Hasan Bozkurt",25},{128,11,"Doc. Dr. Esra Kaplan",17},
    {129,12,"Uzm. Dr. Gamze Tuncer",6},{130,12,"Prof. Dr. Omer Faruk Sen",18},
    {131,13,"Op. Dr. Berkay Yalcin",8},{132,13,"Prof. Dr. Nilufer Uysal",21},{133,13,"Doc. Dr. Kaan Gunes",12},
    {134,14,"Op. Dr. Derya Korkmaz",10},{135,14,"Prof. Dr. Sibel Ozdemir",22},
    {136,15,"Uzm. Dr. Tarik Avci",7},{137,15,"Prof. Dr. Mehmet Eren",26},{138,15,"Doc. Dr. Busra Cinar",15},
    {139,16,"Op. Dr. Yunus Emre Kilic",9},{140,16,"Prof. Dr. Levent Sari",19},
    {141,17,"Uzm. Dr. Irem Ak",5},{142,17,"Prof. Dr. Cengizhan Kara",20},
    {143,18,"Op. Dr. Gokhan Yuksel",10},{144,18,"Prof. Dr. Erhan Yildirim",23},{145,18,"Doc. Dr. Ugur Aslan",16},
    {146,19,"Op. Dr. Nazli Soylu",8},{147,19,"Prof. Dr. Koray Bayrak",17},
    {148,20,"Op. Dr. Furkan Duman",6},{149,20,"Prof. Dr. Orhan Guler",21}
};

int doctorCount = 49;

const char *nodeNames[MAX_NODES] = {
    "Ana Giriş",
    "Acil Servis",
    "Dahiliye",
    "MR / BT",
    "Çocuk",
    "Ortopedi",
    "Cerrahi"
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

/* ===================== Guvenli JSON & Metin Yardimcilari ===================== */

static int japp(char *dst, int cap, int off, const char *s) {
    if (!s || off >= cap - 1) return off;
    int n = (int)strlen(s);
    if (off + n >= cap) n = cap - 1 - off;
    if (n > 0) {
        memcpy(dst + off, s, (size_t)n);
        off += n;
    }
    dst[off] = '\0';
    return off;
}

static int jappEsc(char *dst, int cap, int off, const char *src) {
    if (!src) src = "";
    for (size_t i = 0; src[i] != '\0' && off + 6 < cap; i++) {
        unsigned char c = (unsigned char)src[i];
        if (c == '"' || c == '\\') {
            dst[off++] = '\\';
            dst[off++] = (char)c;
        } else if (c == '\n') {
            dst[off++] = '\\';
            dst[off++] = 'n';
        } else if (c == '\r') {
            dst[off++] = '\\';
            dst[off++] = 'r';
        } else if (c == '\t') {
            dst[off++] = '\\';
            dst[off++] = 't';
        } else if (c < 0x20) {
            dst[off++] = ' ';
        } else {
            dst[off++] = (char)c;
        }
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

static void normalizeTurkishAscii(const char *src, char *dst, size_t cap) {
    size_t o = 0;
    if (!src || cap == 0) {
        if (cap > 0) dst[0] = '\0';
        return;
    }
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
        } else {
            i++;
        }
    }
    dst[o] = '\0';
}

static int charToIdx(char c) {
    if (c == ' ') return 26;
    if (c >= 'a' && c <= 'z') return c - 'a';
    if (c >= 'A' && c <= 'Z') return c - 'A';
    return -1;
}

/* ===================== QuickSort (Doktor Kidemi) ===================== */

int partitionDoctors(Doctor arr[], int low, int high) {
    int pivot = arr[high].seniority;
    int i = low - 1;
    for (int j = low; j < high; j++) {
        if (arr[j].seniority > pivot) {
            i++;
            Doctor t = arr[i]; arr[i] = arr[j]; arr[j] = t;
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
    Patient *node = (Patient*)malloc(sizeof(Patient));
    if (!node) return NULL;
    node->id = id;
    strncpy(node->name, name ? name : "", 63);
    node->name[63] = '\0';
    node->age = age;
    node->left = NULL;
    node->right = NULL;
    node->height = 1;
    return node;
}

Patient* rightRotate(Patient *y) {
    Patient *x = y->left;
    Patient *T2 = x->right;
    x->right = y;
    y->left = T2;
    y->height = maxVal(height(y->left), height(y->right)) + 1;
    x->height = maxVal(height(x->left), height(x->right)) + 1;
    return x;
}

Patient* leftRotate(Patient *x) {
    Patient *y = x->right;
    Patient *T2 = y->left;
    y->left = x;
    x->right = T2;
    x->height = maxVal(height(x->left), height(x->right)) + 1;
    y->height = maxVal(height(y->left), height(y->right)) + 1;
    return y;
}

int getBalance(Patient *n) {
    return (n == NULL) ? 0 : height(n->left) - height(n->right);
}

Patient* insertAVL(Patient *node, int id, const char *name, int age) {
    if (node == NULL) return createPatient(id, name, age);
    if (id < node->id) node->left = insertAVL(node->left, id, name, age);
    else if (id > node->id) node->right = insertAVL(node->right, id, name, age);
    else return node;

    node->height = 1 + maxVal(height(node->left), height(node->right));
    int balance = getBalance(node);

    if (balance > 1 && id < node->left->id) return rightRotate(node);
    if (balance < -1 && id > node->right->id) return leftRotate(node);
    if (balance > 1 && id > node->left->id) {
        node->left = leftRotate(node->left);
        return rightRotate(node);
    }
    if (balance < -1 && id < node->right->id) {
        node->right = rightRotate(node->right);
        return leftRotate(node);
    }
    return node;
}

Patient* searchAVL(Patient *root, int id) {
    if (root == NULL || root->id == id) return root;
    if (id < root->id) return searchAVL(root->left, id);
    return searchAVL(root->right, id);
}

Patient* minValueNode(Patient *node) {
    Patient *current = node;
    while (current->left != NULL) current = current->left;
    return current;
}

Patient* deleteAVL(Patient *root, int id) {
    if (root == NULL) return root;
    if (id < root->id) root->left = deleteAVL(root->left, id);
    else if (id > root->id) root->right = deleteAVL(root->right, id);
    else {
        if ((root->left == NULL) || (root->right == NULL)) {
            Patient *temp = root->left ? root->left : root->right;
            if (temp == NULL) {
                temp = root;
                root = NULL;
            } else {
                *root = *temp;
            }
            free(temp);
        } else {
            Patient *temp = minValueNode(root->right);
            root->id = temp->id;
            strncpy(root->name, temp->name, 63);
            root->name[63] = '\0';
            root->age = temp->age;
            root->right = deleteAVL(root->right, temp->id);
        }
    }
    if (root == NULL) return root;

    root->height = 1 + maxVal(height(root->left), height(root->right));
    int balance = getBalance(root);

    if (balance > 1 && getBalance(root->left) >= 0) return rightRotate(root);
    if (balance > 1 && getBalance(root->left) < 0) {
        root->left = leftRotate(root->left);
        return rightRotate(root);
    }
    if (balance < -1 && getBalance(root->right) <= 0) return leftRotate(root);
    if (balance < -1 && getBalance(root->right) > 0) {
        root->right = rightRotate(root->right);
        return leftRotate(root);
    }
    return root;
}

static void freeAVL(Patient *root) {
    if (!root) return;
    freeAVL(root->left);
    freeAVL(root->right);
    free(root);
}

static int countAVL(Patient *root) {
    if (!root) return 0;
    return 1 + countAVL(root->left) + countAVL(root->right);
}

static void inorderToJson(Patient *root, int *first, int *off) {
    if (root == NULL) return;
    inorderToJson(root->left, first, off);
    if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
    *first = 0;
    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "{\"id\":");
    *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, root->id);
    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"name\":\"");
    *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, root->name);
    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\",\"age\":");
    *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, root->age);
    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "}");
    inorderToJson(root->right, first, off);
}

/* ===================== Stack (Undo / Redo) ===================== */

void initStack(Stack *s) { s->top = -1; }

void push(Stack *s, Action act) {
    if (s->top < MAX_RECORDS - 1) s->items[++(s->top)] = act;
}

Action pop(Stack *s) {
    Action empty = {"NONE", {0, 0, "", "", "", 0}};
    if (s->top == -1) return empty;
    return s->items[(s->top)--];
}

/* ===================== Queue (Dairesel FIFO) ===================== */

void initQueue(Queue *q) {
    q->front = 0;
    q->rear = -1;
    q->count = 0;
}

int enqueue(Queue *q, QueueItem item) {
    if (q->count >= MAX_RECORDS) return 0;
    q->rear = (q->rear + 1) % MAX_RECORDS;
    q->items[q->rear] = item;
    q->count++;
    return 1;
}

int dequeue(Queue *q, QueueItem *out) {
    if (q->count <= 0) return 0;
    *out = q->items[q->front];
    q->front = (q->front + 1) % MAX_RECORDS;
    q->count--;
    return 1;
}

/* ===================== Min-Heap (Oncelikli Triyaj Kuyrugu) ===================== */

static void initMinHeap(MinHeap *h) {
    h->size = 0;
    h->nextSeq = 1;
}

static int heapLess(QueueItem a, QueueItem b) {
    if (a.priority != b.priority) return a.priority < b.priority;
    return a.seq < b.seq;
}

static int heapPush(MinHeap *h, QueueItem item) {
    if (h->size >= MAX_RECORDS) return 0;
    if (item.seq <= 0) item.seq = h->nextSeq++;
    int i = h->size++;
    h->items[i] = item;
    while (i > 0) {
        int parent = (i - 1) / 2;
        if (heapLess(h->items[i], h->items[parent])) {
            QueueItem tmp = h->items[i];
            h->items[i] = h->items[parent];
            h->items[parent] = tmp;
            i = parent;
        } else break;
    }
    return 1;
}

static int heapPop(MinHeap *h, QueueItem *out) {
    if (h->size <= 0) return 0;
    if (out) *out = h->items[0];
    h->size--;
    if (h->size > 0) {
        h->items[0] = h->items[h->size];
        int i = 0;
        while (1) {
            int l = 2 * i + 1;
            int r = 2 * i + 2;
            int smallest = i;
            if (l < h->size && heapLess(h->items[l], h->items[smallest])) smallest = l;
            if (r < h->size && heapLess(h->items[r], h->items[smallest])) smallest = r;
            if (smallest != i) {
                QueueItem tmp = h->items[i];
                h->items[i] = h->items[smallest];
                h->items[smallest] = tmp;
                i = smallest;
            } else break;
        }
    }
    return 1;
}

/* ===================== Trie (Hasta On-Ek Arama, Turkce Destekli) ===================== */

TrieNode* createTrieNode() {
    return (TrieNode*)calloc(1, sizeof(TrieNode));
}

static void trieAddId(TrieNode *node, int patientId) {
    for (IdNode *cur = node->ids; cur != NULL; cur = cur->next) {
        if (cur->id == patientId) return;
    }
    IdNode *n = (IdNode*)malloc(sizeof(IdNode));
    if (!n) return;
    n->id = patientId;
    n->next = node->ids;
    node->ids = n;
    node->isEnd = 1;
}

static void trieInsertWord(TrieNode *root, const char *normWord, int patientId) {
    TrieNode *cur = root;
    int addedAny = 0;
    for (int i = 0; normWord[i] != '\0'; i++) {
        int idx = charToIdx(normWord[i]);
        if (idx < 0) continue;
        if (cur->children[idx] == NULL) cur->children[idx] = createTrieNode();
        cur = cur->children[idx];
        addedAny = 1;
    }
    if (addedAny) trieAddId(cur, patientId);
}

void trieInsert(TrieNode *root, const char *name, int patientId) {
    if (!root || !name) return;
    char norm[128];
    normalizeTurkishAscii(name, norm, sizeof norm);
    trieInsertWord(root, norm, patientId);
    for (int i = 0; norm[i] != '\0'; i++) {
        if (norm[i] == ' ' && norm[i + 1] != '\0' && norm[i + 1] != ' ') {
            trieInsertWord(root, norm + i + 1, patientId);
        }
    }
}

static int seenContains(int *seen, int seenCount, int id) {
    for (int i = 0; i < seenCount; i++) {
        if (seen[i] == id) return 1;
    }
    return 0;
}

static void collectTriePatients(TrieNode *node, int *first, int *off, int *seen, int *seenCount) {
    if (node == NULL) return;
    if (node->isEnd) {
        for (IdNode *idCur = node->ids; idCur != NULL; idCur = idCur->next) {
            if (*seenCount < MAX_RECORDS && !seenContains(seen, *seenCount, idCur->id)) {
                Patient *p = searchAVL(patientRoot, idCur->id);
                if (p != NULL) {
                    seen[(*seenCount)++] = p->id;
                    if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
                    *first = 0;
                    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "{\"id\":");
                    *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, p->id);
                    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"name\":\"");
                    *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, p->name);
                    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\",\"age\":");
                    *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, p->age);
                    *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "}");
                }
            }
        }
    }
    for (int i = 0; i < ALPHABET_SIZE; i++) {
        if (node->children[i] != NULL) {
            collectTriePatients(node->children[i], first, off, seen, seenCount);
        }
    }
}

void rebuildTrieFromAVL(Patient *root) {
    if (root == NULL) return;
    trieInsert(trieRoot, root->name, root->id);
    rebuildTrieFromAVL(root->left);
    rebuildTrieFromAVL(root->right);
}

void freeTrie(TrieNode *node) {
    if (node == NULL) return;
    for (int i = 0; i < ALPHABET_SIZE; i++) freeTrie(node->children[i]);
    IdNode *cur = node->ids;
    while (cur) {
        IdNode *nxt = cur->next;
        free(cur);
        cur = nxt;
    }
    free(node);
}

static int countTrieNodes(TrieNode *node) {
    if (!node) return 0;
    int c = 1;
    for (int i = 0; i < ALPHABET_SIZE; i++) c += countTrieNodes(node->children[i]);
    return c;
}

/* ===================== Katalog Trie (Klinik + Doktor Arama) ===================== */

static CatalogTrieNode* createCatalogTrieNode() {
    return (CatalogTrieNode*)calloc(1, sizeof(CatalogTrieNode));
}

static void freeCatalogTrie(CatalogTrieNode *node) {
    if (!node) return;
    for (int i = 0; i < ALPHABET_SIZE; i++) freeCatalogTrie(node->children[i]);
    CatEntry *e = node->entries;
    while (e) {
        CatEntry *nxt = e->next;
        free(e);
        e = nxt;
    }
    free(node);
}

static int countCatalogTrieNodes(CatalogTrieNode *node) {
    if (!node) return 0;
    int c = 1;
    for (int i = 0; i < ALPHABET_SIZE; i++) c += countCatalogTrieNodes(node->children[i]);
    return c;
}

static void catalogAddEntry(CatalogTrieNode *node, int kind, int refId) {
    for (CatEntry *e = node->entries; e != NULL; e = e->next) {
        if (e->kind == kind && e->refId == refId) return;
    }
    CatEntry *ne = (CatEntry*)malloc(sizeof(CatEntry));
    if (!ne) return;
    ne->kind = kind;
    ne->refId = refId;
    ne->next = node->entries;
    node->entries = ne;
}

static void catalogInsertWord(CatalogTrieNode *root, const char *normStr, int kind, int refId) {
    CatalogTrieNode *cur = root;
    int ok = 0;
    for (int i = 0; normStr[i] != '\0'; i++) {
        int idx = charToIdx(normStr[i]);
        if (idx < 0) continue;
        if (!cur->children[idx]) cur->children[idx] = createCatalogTrieNode();
        cur = cur->children[idx];
        ok = 1;
    }
    if (ok) catalogAddEntry(cur, kind, refId);
}

static void catalogInsertAllWords(CatalogTrieNode *root, const char *text, int kind, int refId) {
    if (!root || !text) return;
    char norm[160];
    normalizeTurkishAscii(text, norm, sizeof norm);
    int start = 0;
    while (norm[start] == ' ') start++;
    if (norm[start] != '\0') catalogInsertWord(root, norm + start, kind, refId);
    for (int i = start; norm[i] != '\0'; i++) {
        if (norm[i] == ' ' && norm[i + 1] != '\0' && norm[i + 1] != ' ') {
            catalogInsertWord(root, norm + i + 1, kind, refId);
        }
    }
}

static void rebuildCatalogTrie() {
    if (catalogTrieRoot) freeCatalogTrie(catalogTrieRoot);
    catalogTrieRoot = createCatalogTrieNode();
    for (int i = 0; i < MAX_CLINICS; i++) {
        catalogInsertAllWords(catalogTrieRoot, clinics[i], 1, i);
    }
    for (int i = 0; i < doctorCount; i++) {
        catalogInsertAllWords(catalogTrieRoot, doctors[i].name, 2, doctors[i].docId);
        if (doctors[i].clinicIndex >= 0 && doctors[i].clinicIndex < MAX_CLINICS) {
            catalogInsertAllWords(catalogTrieRoot, clinics[doctors[i].clinicIndex], 2, doctors[i].docId);
        }
    }
}

static int findDoctorIndexById(int docId) {
    for (int i = 0; i < doctorCount; i++) {
        if (doctors[i].docId == docId) return i;
    }
    return -1;
}

static void collectCatalogTrie(CatalogTrieNode *node, int *first, int *off, int *seenKeys, int *seenCount, int limit) {
    if (!node || *seenCount >= limit) return;
    for (CatEntry *e = node->entries; e != NULL && *seenCount < limit; e = e->next) {
        int key = e->kind * 1000000 + e->refId;
        if (seenContains(seenKeys, *seenCount, key)) continue;
        seenKeys[(*seenCount)++] = key;
        if (e->kind == 1 && e->refId >= 0 && e->refId < MAX_CLINICS) {
            if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
            *first = 0;
            *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "{\"type\":\"clinic\",\"clinicIndex\":");
            *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, e->refId);
            *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"label\":\"");
            *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, clinics[e->refId]);
            *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\"}");
        } else if (e->kind == 2) {
            int di = findDoctorIndexById(e->refId);
            if (di >= 0) {
                if (!(*first)) *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",");
                *first = 0;
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "{\"type\":\"doctor\",\"docId\":");
                *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].docId);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"clinicIndex\":");
                *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].clinicIndex);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, ",\"clinic\":\"");
                *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, clinics[doctors[di].clinicIndex]);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\",\"label\":\"");
                *off = jappEsc(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].name);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "\",\"seniority\":");
                *off = jappInt(jsonBuffer, JSON_BUF_CAP, *off, doctors[di].seniority);
                *off = japp(jsonBuffer, JSON_BUF_CAP, *off, "}");
            }
        }
    }
    for (int i = 0; i < ALPHABET_SIZE && *seenCount < limit; i++) {
        if (node->children[i]) collectCatalogTrie(node->children[i], first, off, seenKeys, seenCount, limit);
    }
}

/* ===================== MergeSort & Binary Search (Randevular) ===================== */

void merge(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    for (int i = 0; i < n1; i++) mergeL[i] = arr[l + i];
    for (int j = 0; j < n2; j++) mergeR[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) {
        if (mergeL[i].appId <= mergeR[j].appId) arr[k++] = mergeL[i++];
        else arr[k++] = mergeR[j++];
    }
    while (i < n1) arr[k++] = mergeL[i++];
    while (j < n2) arr[k++] = mergeR[j++];
}

void mergeSortAppointments(Appointment arr[], int l, int r) {
    if (l < r) {
        int m = l + (r - l) / 2;
        mergeSortAppointments(arr, l, m);
        mergeSortAppointments(arr, m + 1, r);
        merge(arr, l, m, r);
    }
}

int compareSlotKey(Appointment a, const char *clinic, const char *date, int timeSlot) {
    int c = strcmp(a.clinic, clinic);
    if (c != 0) return c;
    int d = strcmp(a.date, date);
    if (d != 0) return d;
    return a.timeSlot - timeSlot;
}

void mergeSlot(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    for (int i = 0; i < n1; i++) mergeL[i] = arr[l + i];
    for (int j = 0; j < n2; j++) mergeR[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) {
        if (compareSlotKey(mergeL[i], mergeR[j].clinic, mergeR[j].date, mergeR[j].timeSlot) <= 0) arr[k++] = mergeL[i++];
        else arr[k++] = mergeR[j++];
    }
    while (i < n1) arr[k++] = mergeL[i++];
    while (j < n2) arr[k++] = mergeR[j++];
}

void mergeSortBySlot(Appointment arr[], int l, int r) {
    if (l < r) {
        int m = l + (r - l) / 2;
        mergeSortBySlot(arr, l, m);
        mergeSortBySlot(arr, m + 1, r);
        mergeSlot(arr, l, m, r);
    }
}

int binarySearchSlot(Appointment arr[], int l, int r, const char *clinic, const char *date, int timeSlot) {
    while (l <= r) {
        int m = l + (r - l) / 2;
        int cmp = compareSlotKey(arr[m], clinic, date, timeSlot);
        if (cmp == 0) return m;
        if (cmp < 0) l = m + 1;
        else r = m - 1;
    }
    return -1;
}

static int compareDoctorSlotKey(Appointment a, const char *doctor, const char *date, int timeSlot) {
    int d1 = strcmp(a.doctor, doctor);
    if (d1 != 0) return d1;
    int d2 = strcmp(a.date, date);
    if (d2 != 0) return d2;
    return a.timeSlot - timeSlot;
}

static void mergeDoctorSlot(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    for (int i = 0; i < n1; i++) mergeL[i] = arr[l + i];
    for (int j = 0; j < n2; j++) mergeR[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) {
        if (compareDoctorSlotKey(mergeL[i], mergeR[j].doctor, mergeR[j].date, mergeR[j].timeSlot) <= 0) arr[k++] = mergeL[i++];
        else arr[k++] = mergeR[j++];
    }
    while (i < n1) arr[k++] = mergeL[i++];
    while (j < n2) arr[k++] = mergeR[j++];
}

static void mergeSortByDoctorSlot(Appointment arr[], int l, int r) {
    if (l < r) {
        int m = l + (r - l) / 2;
        mergeSortByDoctorSlot(arr, l, m);
        mergeSortByDoctorSlot(arr, m + 1, r);
        mergeDoctorSlot(arr, l, m, r);
    }
}

static int binarySearchDoctorSlot(Appointment arr[], int l, int r, const char *doctor, const char *date, int timeSlot) {
    while (l <= r) {
        int m = l + (r - l) / 2;
        int cmp = compareDoctorSlotKey(arr[m], doctor, date, timeSlot);
        if (cmp == 0) return m;
        if (cmp < 0) l = m + 1;
        else r = m - 1;
    }
    return -1;
}

int removeAppointmentById(int targetId, Appointment *removedOut) {
    for (int i = 0; i < appCount; i++) {
        if (appointments[i].appId == targetId) {
            if (removedOut != NULL) *removedOut = appointments[i];
            for (int j = i; j < appCount - 1; j++) appointments[j] = appointments[j + 1];
            appCount--;
            return 1;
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
    uint32_t m[64], a, b, c, d, e, f, g, h, t1, t2;
    for (int i = 0; i < 16; i++) {
        m[i] = ((uint32_t)data[i*4] << 24) | ((uint32_t)data[i*4+1] << 16) |
               ((uint32_t)data[i*4+2] << 8) | ((uint32_t)data[i*4+3]);
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ROTR32(m[i-15], 7) ^ ROTR32(m[i-15], 18) ^ (m[i-15] >> 3);
        uint32_t s1 = ROTR32(m[i-2], 17) ^ ROTR32(m[i-2], 19) ^ (m[i-2] >> 10);
        m[i] = m[i-16] + s0 + m[i-7] + s1;
    }
    a = ctx->state[0]; b = ctx->state[1]; c = ctx->state[2]; d = ctx->state[3];
    e = ctx->state[4]; f = ctx->state[5]; g = ctx->state[6]; h = ctx->state[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ROTR32(e, 6) ^ ROTR32(e, 11) ^ ROTR32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        t1 = h + S1 + ch + SHA256_K[i] + m[i];
        uint32_t S0 = ROTR32(a, 2) ^ ROTR32(a, 13) ^ ROTR32(a, 22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
    }
    ctx->state[0] += a; ctx->state[1] += b; ctx->state[2] += c; ctx->state[3] += d;
    ctx->state[4] += e; ctx->state[5] += f; ctx->state[6] += g; ctx->state[7] += h;
}

static void sha256_init(SHA256_CTX *ctx) {
    ctx->datalen = 0; ctx->bitlen = 0;
    ctx->state[0] = 0x6a09e667; ctx->state[1] = 0xbb67ae85;
    ctx->state[2] = 0x3c6ef372; ctx->state[3] = 0xa54ff53a;
    ctx->state[4] = 0x510e527f; ctx->state[5] = 0x9b05688c;
    ctx->state[6] = 0x1f83d9ab; ctx->state[7] = 0x5be0cd19;
}

static void sha256_update(SHA256_CTX *ctx, const uint8_t *data, size_t len) {
    for (size_t i = 0; i < len; i++) {
        ctx->data[ctx->datalen++] = (uint8_t)data[i];
        if (ctx->datalen == 64) {
            sha256_transform(ctx, ctx->data);
            ctx->bitlen += 512;
            ctx->datalen = 0;
        }
    }
}

static void sha256_final(SHA256_CTX *ctx, uint8_t hash[32]) {
    size_t i = ctx->datalen;
    if (ctx->datalen < 56) {
        ctx->data[i++] = 0x80;
        while (i < 56) ctx->data[i++] = 0;
    } else {
        ctx->data[i++] = 0x80;
        while (i < 64) ctx->data[i++] = 0;
        sha256_transform(ctx, ctx->data);
        memset(ctx->data, 0, 56);
    }
    ctx->bitlen += (uint64_t)ctx->datalen * 8;
    for (int j = 0; j < 8; j++) ctx->data[63 - j] = (uint8_t)((ctx->bitlen >> (8 * j)) & 0xff);
    sha256_transform(ctx, ctx->data);
    for (int j = 0; j < 8; j++) {
        hash[j*4 + 0] = (uint8_t)((ctx->state[j] >> 24) & 0xff);
        hash[j*4 + 1] = (uint8_t)((ctx->state[j] >> 16) & 0xff);
        hash[j*4 + 2] = (uint8_t)((ctx->state[j] >> 8) & 0xff);
        hash[j*4 + 3] = (uint8_t)(ctx->state[j] & 0xff);
    }
}

static void hmac_setup(SHA256_CTX *inner, SHA256_CTX *outer, const uint8_t *key, size_t keylen) {
    uint8_t k[64], pad[64];
    memset(k, 0, 64);
    if (keylen > 64) {
        SHA256_CTX t;
        sha256_init(&t); sha256_update(&t, key, keylen); sha256_final(&t, k);
    } else {
        memcpy(k, key, keylen);
    }
    sha256_init(inner);
    for (int i = 0; i < 64; i++) pad[i] = (uint8_t)(k[i] ^ 0x36);
    sha256_update(inner, pad, 64);
    sha256_init(outer);
    for (int i = 0; i < 64; i++) pad[i] = (uint8_t)(k[i] ^ 0x5c);
    sha256_update(outer, pad, 64);
}

static void hmac_run(SHA256_CTX *baseIn, SHA256_CTX *baseOut, const uint8_t *msg, size_t len, uint8_t out[32]) {
    SHA256_CTX ic = *baseIn, oc = *baseOut;
    uint8_t ih[32];
    sha256_update(&ic, msg, len);
    sha256_final(&ic, ih);
    sha256_update(&oc, ih, 32);
    sha256_final(&oc, out);
}

static void pbkdf2_sha256(const uint8_t *pass, size_t passlen, const uint8_t *salt, size_t saltlen, int iter, uint8_t out[32]) {
    SHA256_CTX baseIn, baseOut;
    hmac_setup(&baseIn, &baseOut, pass, passlen);
    uint8_t msg[80], u[32], t[32];
    memcpy(msg, salt, saltlen);
    msg[saltlen+0] = 0; msg[saltlen+1] = 0; msg[saltlen+2] = 0; msg[saltlen+3] = 1;
    hmac_run(&baseIn, &baseOut, msg, saltlen + 4, u);
    memcpy(t, u, 32);
    for (int i = 1; i < iter; i++) {
        hmac_run(&baseIn, &baseOut, u, 32, u);
        for (int j = 0; j < 32; j++) t[j] ^= u[j];
    }
    memcpy(out, t, 32);
}

static int hexVal(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int hexToBytes(const char *hex, uint8_t *out, int maxLen) {
    if (!hex) return 0;
    size_t L = strlen(hex);
    if (L == 0 || (L % 2) != 0) return 0;
    int n = 0;
    for (size_t i = 0; i < L; i += 2) {
        int h = hexVal(hex[i]), l = hexVal(hex[i + 1]);
        if (h < 0 || l < 0 || n >= maxLen) return 0;
        out[n++] = (uint8_t)((h << 4) | l);
    }
    return n;
}

static void bytesToHex(const uint8_t *in, int len, char *out) {
    const char *H = "0123456789abcdef";
    for (int i = 0; i < len; i++) {
        out[i*2] = H[in[i] >> 4];
        out[i*2 + 1] = H[in[i] & 15];
    }
    out[len*2] = '\0';
}

static int strEqCI(const char *a, const char *b) {
    if (!a || !b) return 0;
    while (*a && *b) {
        if (tolower((unsigned char)*a) != tolower((unsigned char)*b)) return 0;
        a++; b++;
    }
    return *a == '\0' && *b == '\0';
}

static int verifySecret(const char *pass, const char *saltHex, const char *hashHex) {
    uint8_t salt[32];
    int slen = hexToBytes(saltHex, salt, 32);
    if (slen <= 0) return 0;
    uint8_t out[32];
    pbkdf2_sha256((const uint8_t*)(pass ? pass : ""), strlen(pass ? pass : ""), salt, (size_t)slen, PBKDF2_ITER, out);
    char hex[65];
    bytesToHex(out, 32, hex);
    return strcmp(hex, hashHex ? hashHex : "") == 0;
}

static char hashOut[65];

EMSCRIPTEN_KEEPALIVE
const char* wasm_hash_password(const char* pass, const char* saltHex) {
    uint8_t salt[32];
    int slen = hexToBytes(saltHex, salt, 32);
    if (slen <= 0) { strcpy(hashOut, ""); return hashOut; }
    uint8_t out[32];
    pbkdf2_sha256((const uint8_t*)(pass ? pass : ""), strlen(pass ? pass : ""), salt, (size_t)slen, PBKDF2_ITER, out);
    bytesToHex(out, 32, hashOut);
    return hashOut;
}

/* ===================== Online Randevular (E-Hekim) & Slot Kilidi ===================== */

static int hhmmToInt(const char *t) {
    int v = 0;
    if (!t) return 0;
    for (int i = 0; t[i]; i++) {
        if (t[i] >= '0' && t[i] <= '9') v = v * 10 + (t[i] - '0');
    }
    return v;
}

static void isoToTr(const char *iso, char *out) {
    if (!iso || strlen(iso) < 10) { strcpy(out, ""); return; }
    snprintf(out, 16, "%c%c/%c%c/%c%c%c%c", iso[8], iso[9], iso[5], iso[6], iso[0], iso[1], iso[2], iso[3]);
}

static void trToIso(const char *tr, char *out) {
    if (!tr || strlen(tr) < 10) { strcpy(out, ""); return; }
    snprintf(out, 12, "%c%c%c%c-%c%c-%c%c", tr[6], tr[7], tr[8], tr[9], tr[3], tr[4], tr[0], tr[1]);
}

static int isOnlineSlotBooked(const char *doctor, const char *dateISO, int timeSlot) {
    if (!doctor || !dateISO || !dateISO[0]) return 0;
    for (int i = 0; i < onlineCount; i++) {
        if (strcmp(onlineApps[i].doctor, doctor) == 0 &&
            strcmp(onlineApps[i].dateISO, dateISO) == 0 &&
            hhmmToInt(onlineApps[i].time) == timeSlot) {
            return 1;
        }
    }
    return 0;
}

static int slotBookedInternal(const char *doctor, const char *dateISO, const char *timeStr) {
    if (!doctor || !dateISO || !timeStr) return 0;
    char tr[16];
    isoToTr(dateISO, tr);
    int ts = hhmmToInt(timeStr);
    if (appCount > 0) {
        static Appointment tmpDoc[MAX_RECORDS];
        for (int i = 0; i < appCount; i++) tmpDoc[i] = appointments[i];
        mergeSortByDoctorSlot(tmpDoc, 0, appCount - 1);
        if (binarySearchDoctorSlot(tmpDoc, 0, appCount - 1, doctor, tr, ts) != -1) return 1;
    }
    if (isOnlineSlotBooked(doctor, dateISO, ts)) return 1;
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_is_slot_booked(const char *doctor, const char *dateISO, const char *time) {
    return slotBookedInternal(doctor, dateISO, time);
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_online_appointment(int appId, const char* clinic, const char* doctor, const char* dateISO, const char* day, const char* time, const char* patientName, const char* tc) {
    if (onlineCount >= MAX_RECORDS) return -2;
    if (slotBookedInternal(doctor, dateISO, time)) return -3;
    OnlineApp *a = &onlineApps[onlineCount++];
    a->appId = appId;
    strncpy(a->clinic, clinic ? clinic : "", 79); a->clinic[79] = '\0';
    strncpy(a->doctor, doctor ? doctor : "", 63); a->doctor[63] = '\0';
    strncpy(a->dateISO, dateISO ? dateISO : "", 11); a->dateISO[11] = '\0';
    strncpy(a->day, day ? day : "", 43); a->day[43] = '\0';
    strncpy(a->time, time ? time : "", 7); a->time[7] = '\0';
    strncpy(a->patientName, patientName ? patientName : "", 63); a->patientName[63] = '\0';
    strncpy(a->tc, tc ? tc : "", 15); a->tc[15] = '\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_online_appointment(int appId) {
    for (int i = 0; i < onlineCount; i++) {
        if (onlineApps[i].appId == appId) {
            for (int j = i; j < onlineCount - 1; j++) onlineApps[j] = onlineApps[j + 1];
            onlineCount--;
            return 1;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_online_appointments() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < onlineCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"appId\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].appId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"doctor\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].doctor);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"dateISO\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].dateISO);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"day\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].day);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"time\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].time);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"patientName\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].patientName);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"tc\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, onlineApps[i].tc);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Doktor Yonetimi ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_set_doctor_auth(int docId, const char* email, const char* saltHex, const char* hashHex) {
    if (!email || !email[0] || !saltHex || !saltHex[0] || !hashHex || !hashHex[0]) return 0;
    for (int i = 0; i < docAuthCount; i++) {
        if (docAuths[i].docId == docId) {
            strncpy(docAuths[i].email, email, 79); docAuths[i].email[79] = '\0';
            strncpy(docAuths[i].salt, saltHex, 32); docAuths[i].salt[32] = '\0';
            strncpy(docAuths[i].hash, hashHex, 64); docAuths[i].hash[64] = '\0';
            return 1;
        }
    }
    if (docAuthCount >= MAX_DOC_AUTH) return 0;
    DocAuth *d = &docAuths[docAuthCount++];
    d->docId = docId;
    strncpy(d->email, email, 79); d->email[79] = '\0';
    strncpy(d->salt, saltHex, 32); d->salt[32] = '\0';
    strncpy(d->hash, hashHex, 64); d->hash[64] = '\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_doctor(int docId, const char* name, int clinicIndex, int seniority, const char* email, const char* saltHex, const char* hashHex) {
    for (int i = 0; i < doctorCount; i++) { if (doctors[i].docId == docId) return 0; }
    if (doctorCount >= MAX_DOCTORS) return -2;
    if (clinicIndex < 0 || clinicIndex >= MAX_CLINICS) clinicIndex = 0;
    Doctor *d = &doctors[doctorCount++];
    d->docId = docId;
    d->clinicIndex = clinicIndex;
    strncpy(d->name, name ? name : "", 63); d->name[63] = '\0';
    d->seniority = seniority;
    if (email && email[0]) wasm_set_doctor_auth(docId, email, saltHex ? saltHex : "", hashHex ? hashHex : "");
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_remove_doctor(int docId) {
    int idx = -1;
    for (int i = 0; i < doctorCount; i++) { if (doctors[i].docId == docId) { idx = i; break; } }
    if (idx < 0) return 0;
    for (int j = idx; j < doctorCount - 1; j++) doctors[j] = doctors[j + 1];
    doctorCount--;
    for (int i = 0; i < docAuthCount; i++) {
        if (docAuths[i].docId == docId) {
            for (int j = i; j < docAuthCount - 1; j++) docAuths[j] = docAuths[j + 1];
            docAuthCount--;
            break;
        }
    }
    rebuildCatalogTrie();
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_doctor(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!email || !email[0]) return jsonBuffer;
    for (int i = 0; i < docAuthCount; i++) {
        if (strEqCI(docAuths[i].email, email)) {
            if (!verifySecret(pass, docAuths[i].salt, docAuths[i].hash)) return jsonBuffer;
            int id = docAuths[i].docId;
            Doctor *doc = NULL;
            for (int k = 0; k < doctorCount; k++) { if (doctors[k].docId == id) { doc = &doctors[k]; break; } }
            if (!doc) return jsonBuffer;
            int off = 0;
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"doctor\",\"docId\":");
            off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doc->docId);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\"");
            off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doc->name);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\"");
            off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, docAuths[i].email);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinicIndex\":");
            off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doc->clinicIndex);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\"");
            off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinics[doc->clinicIndex]);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":");
            off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doc->seniority);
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
    strncpy(adminAcc.email, email, 79); adminAcc.email[79] = '\0';
    strncpy(adminAcc.salt, saltHex, 32); adminAcc.salt[32] = '\0';
    strncpy(adminAcc.hash, hashHex, 64); adminAcc.hash[64] = '\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_admin(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!adminAcc.exists || !strEqCI(adminAcc.email, email)) return jsonBuffer;
    if (!verifySecret(pass, adminAcc.salt, adminAcc.hash)) return jsonBuffer;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"admin\",\"email\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, adminAcc.email);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_load_user(const char* name, const char* email, const char* saltHex, const char* hashHex) {
    if (!email || !email[0] || !saltHex || !saltHex[0] || !hashHex || !hashHex[0]) return 0;
    for (int i = 0; i < accountCount; i++) { if (strEqCI(accounts[i].email, email)) return 0; }
    if (accountCount >= MAX_RECORDS) return 0;
    UserAccount *u = &accounts[accountCount++];
    strncpy(u->name, name ? name : "", 63); u->name[63] = '\0';
    strncpy(u->email, email, 79); u->email[79] = '\0';
    strncpy(u->salt, saltHex, 32); u->salt[32] = '\0';
    strncpy(u->hash, hashHex, 64); u->hash[64] = '\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_user(const char* name, const char* email, const char* pass, const char* saltHex) {
    if (!email || !email[0] || !saltHex) return -1;
    for (int i = 0; i < accountCount; i++) { if (strEqCI(accounts[i].email, email)) return 0; }
    if (accountCount >= MAX_RECORDS) return -2;
    uint8_t salt[32];
    int slen = hexToBytes(saltHex, salt, 32);
    if (slen <= 0) return -1;
    uint8_t out[32];
    pbkdf2_sha256((const uint8_t*)(pass ? pass : ""), strlen(pass ? pass : ""), salt, (size_t)slen, PBKDF2_ITER, out);
    char hex[65];
    bytesToHex(out, 32, hex);
    UserAccount *u = &accounts[accountCount++];
    strncpy(u->name, name ? name : "", 63); u->name[63] = '\0';
    strncpy(u->email, email, 79); u->email[79] = '\0';
    strncpy(u->salt, saltHex, 32); u->salt[32] = '\0';
    strncpy(u->hash, hex, 64); u->hash[64] = '\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_login_user(const char* email, const char* pass) {
    strcpy(jsonBuffer, "{}");
    if (!email || !email[0]) return jsonBuffer;
    for (int i = 0; i < accountCount; i++) {
        if (strEqCI(accounts[i].email, email)) {
            if (!verifySecret(pass, accounts[i].salt, accounts[i].hash)) return jsonBuffer;
            int off = 0;
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"role\":\"user\",\"name\":\"");
            off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].name);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\"");
            off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].email);
            off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
            return jsonBuffer;
        }
    }
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_users_full() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < accountCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"email\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].email);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"salt\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].salt);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"hash\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, accounts[i].hash);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Baslatma & Klinik / Doktor API ===================== */

EMSCRIPTEN_KEEPALIVE
void wasm_init() {
    initStack(&undoStack);
    initStack(&redoStack);
    initQueue(&waitingQueue);
    initMinHeap(&triageHeap);
    docScheduleCount = 0;
    memset(blockedEdge, 0, sizeof(blockedEdge));
    if (trieRoot != NULL) freeTrie(trieRoot);
    trieRoot = createTrieNode();
    rebuildCatalogTrie();
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinics() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < MAX_CLINICS; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinics[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_all() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < doctorCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        char email[80];
        const char *em = NULL;
        for (int k = 0; k < docAuthCount; k++) {
            if (docAuths[k].docId == doctors[i].docId && docAuths[k].email[0]) {
                em = docAuths[k].email;
                break;
            }
        }
        if (!em) {
            snprintf(email, sizeof email, "dr%d@medeniyet.edu.tr", doctors[i].docId);
            em = email;
        }
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"id\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctors[i].docId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinicIndex\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctors[i].clinicIndex);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinic\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, clinics[doctors[i].clinicIndex]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, doctors[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctors[i].seniority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"email\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, em);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_by_clinic(int clinicIdx) {
    Doctor deptDocs[MAX_DOCTORS];
    int count = 0;
    for (int i = 0; i < doctorCount; i++) {
        if (doctors[i].clinicIndex == clinicIdx) deptDocs[count++] = doctors[i];
    }
    if (count > 1) quickSortDoctors(deptDocs, 0, count - 1);
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < count; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"id\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, deptDocs[i].docId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, deptDocs[i].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"seniority\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, deptDocs[i].seniority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Hasta (AVL + Trie) API ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_add_patient(int id, const char *name, int age) {
    if (searchAVL(patientRoot, id) != NULL) return 0;
    patientRoot = insertAVL(patientRoot, id, name ? name : "", age);
    if (trieRoot == NULL) trieRoot = createTrieNode();
    trieInsert(trieRoot, name ? name : "", id);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_patient(int id) {
    if (searchAVL(patientRoot, id) == NULL) return 0;
    patientRoot = deleteAVL(patientRoot, id);
    if (trieRoot != NULL) freeTrie(trieRoot);
    trieRoot = createTrieNode();
    rebuildTrieFromAVL(patientRoot);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_patients() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    int first = 1;
    inorderToJson(patientRoot, &first, &off);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_trie_search_patients(const char *prefix) {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    if (trieRoot != NULL && prefix != NULL) {
        char norm[128];
        normalizeTurkishAscii(prefix, norm, sizeof norm);
        int start = 0;
        while (norm[start] == ' ') start++;
        TrieNode *cur = trieRoot;
        int ok = (norm[start] != '\0');
        for (int i = start; ok && norm[i] != '\0'; i++) {
            int idx = charToIdx(norm[i]);
            if (idx < 0) continue;
            if (cur->children[idx] == NULL) { ok = 0; break; }
            cur = cur->children[idx];
        }
        if (ok) {
            int first = 1;
            int seen[MAX_RECORDS];
            int seenCount = 0;
            collectTriePatients(cur, &first, &off, seen, &seenCount);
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
    if (catalogTrieRoot != NULL && prefix != NULL) {
        char norm[128];
        normalizeTurkishAscii(prefix, norm, sizeof norm);
        int start = 0;
        while (norm[start] == ' ') start++;
        CatalogTrieNode *cur = catalogTrieRoot;
        int ok = (norm[start] != '\0');
        for (int i = start; ok && norm[i] != '\0'; i++) {
            int idx = charToIdx(norm[i]);
            if (idx < 0) continue;
            if (!cur->children[idx]) { ok = 0; break; }
            cur = cur->children[idx];
        }
        if (ok) {
            int first = 1;
            int seen[64];
            int seenCount = 0;
            collectCatalogTrie(cur, &first, &off, seen, &seenCount, limit);
        }
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Randevu + Undo/Redo + Binary Search API ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_add_appointment(int appId, int patientId, const char *clinic, const char *doctor, const char *date, int timeSlot) {
    if (appCount >= MAX_RECORDS) return -2;
    if (searchAVL(patientRoot, patientId) == NULL) return -1;
    if (!clinic) clinic = "";
    if (!doctor) doctor = "";
    if (!date) date = "";

    for (int i = 0; i < appCount; i++) {
        if (appointments[i].appId == appId) return -4;
        if (strcmp(appointments[i].doctor, doctor) == 0 &&
            strcmp(appointments[i].date, date) == 0 &&
            appointments[i].timeSlot == timeSlot) {
            return -3;
        }
    }
    char iso[12];
    trToIso(date, iso);
    if (iso[0] && isOnlineSlotBooked(doctor, iso, timeSlot)) return -3;

    Appointment a;
    a.appId = appId;
    a.patientId = patientId;
    strncpy(a.clinic, clinic, 79); a.clinic[79] = '\0';
    strncpy(a.doctor, doctor, 63); a.doctor[63] = '\0';
    strncpy(a.date, date, 15); a.date[15] = '\0';
    a.timeSlot = timeSlot;
    appointments[appCount++] = a;

    Action act = {"ADD", a};
    push(&undoStack, act);
    initStack(&redoStack);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_appointment(int appId) {
    Appointment removed;
    if (removeAppointmentById(appId, &removed)) {
        Action act = {"DELETE", removed};
        push(&undoStack, act);
        initStack(&redoStack);
        return 1;
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_clear_history() {
    initStack(&undoStack);
    initStack(&redoStack);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_can_undo() { return undoStack.top >= 0 ? 1 : 0; }

EMSCRIPTEN_KEEPALIVE
int wasm_can_redo() { return redoStack.top >= 0 ? 1 : 0; }

EMSCRIPTEN_KEEPALIVE
int wasm_undo() {
    if (undoStack.top < 0) return 0;
    Action last = pop(&undoStack);
    if (strcmp(last.type, "ADD") == 0) {
        if (removeAppointmentById(last.app.appId, NULL)) {
            push(&redoStack, last);
            return 1;
        }
    } else if (strcmp(last.type, "DELETE") == 0) {
        if (appCount < MAX_RECORDS) {
            appointments[appCount++] = last.app;
            push(&redoStack, last);
            return 2;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_redo() {
    if (redoStack.top < 0) return 0;
    Action act = pop(&redoStack);
    if (strcmp(act.type, "ADD") == 0) {
        if (appCount < MAX_RECORDS) {
            appointments[appCount++] = act.app;
            push(&undoStack, act);
            return 1;
        }
    } else if (strcmp(act.type, "DELETE") == 0) {
        if (removeAppointmentById(act.app.appId, NULL)) {
            push(&undoStack, act);
            return 2;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_appointments_sorted() {
    if (appCount > 1) mergeSortAppointments(appointments, 0, appCount - 1);
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < appCount; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        Patient *p = searchAVL(patientRoot, appointments[i].patientId);
        const char *pName = p ? p->name : "Bilinmeyen";
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"appId\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].appId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientId\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientName\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, pName);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, appointments[i].clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"doctor\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, appointments[i].doctor);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"date\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, appointments[i].date);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"timeSlot\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].timeSlot);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_slot_binary_search(const char *clinic, const char *date, int timeSlot) {
    if (appCount == 0 || !clinic || !date) return 0;
    static Appointment temp[MAX_RECORDS];
    for (int i = 0; i < appCount; i++) temp[i] = appointments[i];
    mergeSortBySlot(temp, 0, appCount - 1);
    return (binarySearchSlot(temp, 0, appCount - 1, clinic, date, timeSlot) != -1) ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_doctor_slot_binary_search(const char *doctor, const char *date, int timeSlot) {
    if (!doctor || !date) return 0;
    if (appCount > 0) {
        static Appointment temp[MAX_RECORDS];
        for (int i = 0; i < appCount; i++) temp[i] = appointments[i];
        mergeSortByDoctorSlot(temp, 0, appCount - 1);
        if (binarySearchDoctorSlot(temp, 0, appCount - 1, doctor, date, timeSlot) != -1) return 1;
    }
    char iso[12];
    trToIso(date, iso);
    if (iso[0] && isOnlineSlotBooked(doctor, iso, timeSlot)) return 1;
    return 0;
}

/* ===================== Kuyruk (FIFO) & Oncelikli Kuyruk (Min-Heap) API ===================== */

EMSCRIPTEN_KEEPALIVE
int wasm_enqueue_waiting(int patientId, const char *name, const char *clinic, int priority) {
    QueueItem item;
    item.patientId = patientId;
    strncpy(item.name, name ? name : "", 63); item.name[63] = '\0';
    strncpy(item.clinic, clinic ? clinic : "", 79); item.clinic[79] = '\0';
    item.priority = priority > 0 ? priority : 1;
    item.seq = 0;
    return enqueue(&waitingQueue, item);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_dequeue_waiting() {
    QueueItem out;
    if (!dequeue(&waitingQueue, &out)) return "{}";
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.patientId);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.name);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.clinic);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.priority);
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
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.items[idx].priority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_pq_enqueue(int patientId, const char *name, const char *clinic, int priority) {
    QueueItem item;
    item.patientId = patientId;
    strncpy(item.name, name ? name : "", 63); item.name[63] = '\0';
    strncpy(item.clinic, clinic ? clinic : "", 79); item.clinic[79] = '\0';
    item.priority = (priority >= 1 && priority <= 5) ? priority : 3;
    item.seq = 0;
    return heapPush(&triageHeap, item);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_pq_dequeue() {
    QueueItem out;
    if (!heapPop(&triageHeap, &out)) return "{}";
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.patientId);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.name);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\"");
    off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, out.clinic);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, out.priority);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_pq_get() {
    static MinHeap copy;
    copy = triageHeap;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    int first = 1;
    QueueItem cur;
    while (heapPop(&copy, &cur)) {
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"patientId\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, cur.patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"name\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, cur.name);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"clinic\":\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, cur.clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"priority\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, cur.priority);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

/* ===================== Graf: Dijkstra + BFS + Dinamik Kapali Koridor ===================== */

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_nodes() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    for (int i = 0; i < MAX_NODES; i++) {
        if (i > 0) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, nodeNames[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_set_edge_blocked(int u, int v, int blocked) {
    if (u < 0 || u >= MAX_NODES || v < 0 || v >= MAX_NODES || u == v) return 0;
    if (graph[u][v] <= 0) return 0;
    int val = blocked ? 1 : 0;
    blockedEdge[u][v] = val;
    blockedEdge[v][u] = val;
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_blocked_edges() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
    int first = 1;
    for (int i = 0; i < MAX_NODES; i++) {
        for (int j = i + 1; j < MAX_NODES; j++) {
            if (graph[i][j] > 0 && blockedEdge[i][j]) {
                if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
                first = 0;
                off = japp(jsonBuffer, JSON_BUF_CAP, off, "[");
                off = jappInt(jsonBuffer, JSON_BUF_CAP, off, i);
                off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
                off = jappInt(jsonBuffer, JSON_BUF_CAP, off, j);
                off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
            }
        }
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_shortest_path_dijkstra(int src, int dst) {
    if (src < 0 || src >= MAX_NODES || dst < 0 || dst >= MAX_NODES) return "{\"distance\":-1,\"path\":[]}";
    int dist[MAX_NODES], visited[MAX_NODES], parent[MAX_NODES];
    for (int i = 0; i < MAX_NODES; i++) { dist[i] = INF; visited[i] = 0; parent[i] = -1; }
    dist[src] = 0;
    for (int c = 0; c < MAX_NODES; c++) {
        int u = -1, minD = INF;
        for (int i = 0; i < MAX_NODES; i++) {
            if (!visited[i] && dist[i] < minD) { minD = dist[i]; u = i; }
        }
        if (u == -1) break;
        visited[u] = 1;
        for (int v = 0; v < MAX_NODES; v++) {
            if (!visited[v] && graph[u][v] > 0 && !blockedEdge[u][v] && dist[u] + graph[u][v] < dist[v]) {
                dist[v] = dist[u] + graph[u][v];
                parent[v] = u;
            }
        }
    }
    if (dist[dst] >= INF) return "{\"distance\":-1,\"path\":[]}";
    int path[MAX_NODES], len = 0;
    for (int cur = dst; cur != -1 && len < MAX_NODES; cur = parent[cur]) path[len++] = cur;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"distance\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, dist[dst]);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"path\":[");
    for (int i = len - 1; i >= 0; i--) {
        if (i < len - 1) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, nodeNames[path[i]]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_shortest_path_bfs(int src, int dst) {
    if (src < 0 || src >= MAX_NODES || dst < 0 || dst >= MAX_NODES) return "{\"hops\":-1,\"distance\":-1,\"path\":[]}";
    int visited[MAX_NODES], parent[MAX_NODES], q[MAX_NODES];
    for (int i = 0; i < MAX_NODES; i++) { visited[i] = 0; parent[i] = -1; }
    int front = 0, rear = 0;
    visited[src] = 1;
    q[rear++] = src;
    while (front < rear) {
        int u = q[front++];
        if (u == dst) break;
        for (int v = 0; v < MAX_NODES; v++) {
            if (!visited[v] && graph[u][v] > 0 && !blockedEdge[u][v]) {
                visited[v] = 1;
                parent[v] = u;
                q[rear++] = v;
            }
        }
    }
    if (!visited[dst]) return "{\"hops\":-1,\"distance\":-1,\"path\":[]}";
    int path[MAX_NODES], len = 0;
    for (int cur = dst; cur != -1 && len < MAX_NODES; cur = parent[cur]) path[len++] = cur;
    int totalDist = 0;
    for (int i = len - 1; i > 0; i--) totalDist += graph[path[i]][path[i - 1]];
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"hops\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, len - 1);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"distance\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, totalDist);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"path\":[");
    for (int i = len - 1; i >= 0; i--) {
        if (i < len - 1) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
        off = jappEsc(jsonBuffer, JSON_BUF_CAP, off, nodeNames[path[i]]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"");
    }
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]}");
    return jsonBuffer;
}

/* ===================== CSV & JSON I/O (Disa / Ice Aktarma) ===================== */

EMSCRIPTEN_KEEPALIVE
const char* wasm_export_csv() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "appId,patientId,patientName,clinic,doctor,date,timeSlot\n");
    for (int i = 0; i < appCount; i++) {
        Patient *p = searchAVL(patientRoot, appointments[i].patientId);
        const char *pName = p ? p->name : "Bilinmeyen";
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].appId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].patientId);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, pName);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, appointments[i].clinic);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, appointments[i].doctor);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, appointments[i].date);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appointments[i].timeSlot);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\n");
    }
    return jsonBuffer;
}

static void trimSpaces(char *s) {
    if (!s) return;
    int len = (int)strlen(s);
    while (len > 0 && (s[len - 1] == '\r' || s[len - 1] == '\n' || s[len - 1] == ' ' || s[len - 1] == '\t' || s[len - 1] == '"')) {
        s[--len] = '\0';
    }
    int start = 0;
    while (s[start] == ' ' || s[start] == '\t' || s[start] == '"') start++;
    if (start > 0) memmove(s, s + start, (size_t)(len - start + 1));
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_import_csv(const char *csvText) {
    int added = 0, skipped = 0;
    if (csvText && csvText[0]) {
        const char *p = csvText;
        char line[512];
        while (*p) {
            int li = 0;
            while (*p && *p != '\n' && li < 510) line[li++] = *p++;
            line[li] = '\0';
            if (*p == '\n') p++;
            trimSpaces(line);
            if (!line[0]) continue;
            if (strncmp(line, "appId", 5) == 0) continue;

            char *cols[8];
            int cCount = 0;
            char *cur = line;
            while (cCount < 7) {
                cols[cCount++] = cur;
                char *comma = strchr(cur, ',');
                if (!comma) break;
                *comma = '\0';
                cur = comma + 1;
            }
            for (int k = 0; k < cCount; k++) trimSpaces(cols[k]);

            int appId = 0, patientId = 0, timeSlot = 0;
            const char *pName = NULL, *clinic = NULL, *doctor = NULL, *date = NULL;
            if (cCount >= 7) {
                appId = atoi(cols[0]); patientId = atoi(cols[1]); pName = cols[2];
                clinic = cols[3]; doctor = cols[4]; date = cols[5]; timeSlot = atoi(cols[6]);
            } else if (cCount == 6) {
                appId = atoi(cols[0]); patientId = atoi(cols[1]); clinic = cols[2];
                doctor = cols[3]; date = cols[4]; timeSlot = atoi(cols[5]);
            } else { skipped++; continue; }

            if (appId <= 0 || patientId <= 0 || !clinic[0] || !doctor[0] || !date[0] || timeSlot <= 0) { skipped++; continue; }
            if (searchAVL(patientRoot, patientId) == NULL) {
                char fallbackName[64];
                if (pName && pName[0]) { strncpy(fallbackName, pName, 63); fallbackName[63] = '\0'; }
                else snprintf(fallbackName, sizeof fallbackName, "Hasta %d", patientId);
                wasm_add_patient(patientId, fallbackName, 30);
            }
            if (wasm_add_appointment(appId, patientId, clinic, doctor, date, timeSlot) == 1) added++;
            else skipped++;
        }
    }
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"added\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, added);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"skipped\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, skipped);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_export_json() {
    static char exportBuf[JSON_BUF_CAP];
    int off = 0;
    off = japp(exportBuf, JSON_BUF_CAP, off, "{\"patients\":");
    off = japp(exportBuf, JSON_BUF_CAP, off, wasm_get_patients());
    off = japp(exportBuf, JSON_BUF_CAP, off, ",\"appointments\":");
    off = japp(exportBuf, JSON_BUF_CAP, off, wasm_get_appointments_sorted());
    off = japp(exportBuf, JSON_BUF_CAP, off, ",\"onlineAppointments\":");
    off = japp(exportBuf, JSON_BUF_CAP, off, wasm_get_online_appointments());
    off = japp(exportBuf, JSON_BUF_CAP, off, ",\"waitingQueue\":");
    off = japp(exportBuf, JSON_BUF_CAP, off, wasm_get_waiting_queue());
    off = japp(exportBuf, JSON_BUF_CAP, off, ",\"priorityQueue\":");
    off = japp(exportBuf, JSON_BUF_CAP, off, wasm_pq_get());
    off = japp(exportBuf, JSON_BUF_CAP, off, "}");
    return exportBuf;
}

/* ===================== Oturum, TC Esleme, Saatler, Tarihler, Graf, Rehber ===================== */

static int sesActive = 0;
static double sesExp = 0;
static char sesRole[16] = "", sesEmail[80] = "", sesName[80] = "", sesDoc[80] = "";
static char sesBuf[640];

EMSCRIPTEN_KEEPALIVE
int wasm_session_set(const char *role, const char *email, const char *name, const char *doctor, double ttlSec) {
    if (ttlSec <= 0) { sesActive = 0; return 0; }
    sesActive = 1;
    sesExp = (double)time(NULL) + ttlSec;
    strncpy(sesRole, role ? role : "", 15); sesRole[15] = '\0';
    strncpy(sesEmail, email ? email : "", 79); sesEmail[79] = '\0';
    strncpy(sesName, name ? name : "", 79); sesName[79] = '\0';
    strncpy(sesDoc, doctor ? doctor : "", 79); sesDoc[79] = '\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_session_get() {
    if (!sesActive) return "null";
    double now = (double)time(NULL);
    if (now >= sesExp) { sesActive = 0; return "null"; }
    char r[140], e[200], n[200], d[200];
    jsonCopy(r, sizeof r, sesRole);
    jsonCopy(e, sizeof e, sesEmail);
    jsonCopy(n, sizeof n, sesName);
    jsonCopy(d, sizeof d, sesDoc);
    snprintf(sesBuf, sizeof sesBuf, "{\"role\":\"%s\",\"email\":\"%s\",\"name\":\"%s\",\"doctorName\":\"%s\",\"remaining\":%d}", r, e, n, d, (int)(sesExp - now));
    return sesBuf;
}

EMSCRIPTEN_KEEPALIVE
int wasm_session_clear() {
    sesActive = 0; sesExp = 0;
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
    if (tcCount >= MAX_TCMAP) return id;
    strncpy(tcEntries[tcCount].tc, tc, 11); tcEntries[tcCount].tc[11] = '\0';
    tcEntries[tcCount].id = id; tcCount++;
    return id;
}

EMSCRIPTEN_KEEPALIVE
int wasm_tc_to_id(const char *tc) {
    if (!tc) tc = "";
    for (int i = 0; i < tcCount; i++) if (strcmp(tcEntries[i].tc, tc) == 0) return tcEntries[i].id;
    uint32_t h = 2166136261u;
    for (int i = 0; tc[i]; i++) { h ^= (unsigned char)tc[i]; h *= 16777619u; }
    int id = (int)(h % 2000000000u) + 1000;
    if (tcCount < MAX_TCMAP) {
        strncpy(tcEntries[tcCount].tc, tc, 11); tcEntries[tcCount].tc[11] = '\0';
        tcEntries[tcCount].id = id; tcCount++;
    }
    return id;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_id_to_tc(int id) {
    for (int i = 0; i < tcCount; i++) if (tcEntries[i].id == id) return tcEntries[i].tc;
    return "";
}

static const int SLOT_VALS[23] = {830,850,900,920,940,1000,1020,1040,1100,1120,1140,1300,1320,1340,1400,1420,1440,1500,1520,1540,1600,1620,1640};
static char slotBuf[256];
static char fmtBuf[8];

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_slots() {
    int off = 0;
    off = japp(slotBuf, sizeof slotBuf, off, "[");
    for (int i = 0; i < 23; i++) {
        if (i > 0) off = japp(slotBuf, sizeof slotBuf, off, ",");
        off = jappInt(slotBuf, sizeof slotBuf, off, SLOT_VALS[i]);
    }
    off = japp(slotBuf, sizeof slotBuf, off, "]");
    return slotBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_format_slot(int v) {
    snprintf(fmtBuf, sizeof fmtBuf, "%02d:%02d", v / 100, v % 100);
    return fmtBuf;
}

static void civilFromDays(long long z, int *y, int *m, int *d) {
    z += 719468;
    long long era = (z >= 0 ? z : z - 146096) / 146097;
    unsigned doe = (unsigned)(z - era * 146097);
    unsigned yoe = (doe - doe/1460 + doe/36524 - doe/146096) / 365;
    long long yy = (long long)yoe + era * 400;
    unsigned doy = doe - (365*yoe + yoe/4 - yoe/100);
    unsigned mp = (5*doy + 2) / 153;
    unsigned dd = doy - (153*mp + 2)/5 + 1;
    unsigned mm = mp + (mp < 10 ? 3 : (unsigned)-9);
    *y = (int)(yy + (mm <= 2));
    *m = (int)mm; *d = (int)dd;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_dates(int mode) {
    static char dateBuf[2048];
    const char *full[7] = {"Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"};
    const char *shrt[7] = {"Paz","Pzt","Sal","Çar","Per","Cum","Cmt"};
    const char **dayNames = (mode == 0) ? full : shrt;
    long long t = (long long)time(NULL) + 3 * 3600;
    long long days = t / 86400;
    int off = 0;
    off = japp(dateBuf, sizeof dateBuf, off, "[");
    for (int i = 0; i < 15; i++) {
        long long z = days + i;
        int y, m, d;
        civilFromDays(z, &y, &m, &d);
        int dow = (int)(((z + 4) % 7 + 7) % 7);
        char item[160];
        snprintf(item, sizeof item, "%s{\"iso\":\"%04d-%02d-%02d\",\"tr\":\"%02d/%02d/%04d\",\"day\":\"%s\"}", i ? "," : "", y, m, d, d, m, y, dayNames[dow]);
        off = japp(dateBuf, sizeof dateBuf, off, item);
    }
    off = japp(dateBuf, sizeof dateBuf, off, "]");
    return dateBuf;
}

typedef struct { int id; const char* name; const char* block; const char* floor; const char* note; int x, y; } LocDef;
static const LocDef LOC_DEFS[7] = {
    {0,"Ana Giriş","A Blok","Zemin","Danışma",90,265},
    {1,"Acil Servis","A Blok","Zemin","7/24 acil",90,100},
    {2,"Dahiliye","A Blok","1. Kat","A-1",230,175},
    {3,"MR / BT","B Blok","Bodrum","Radyoloji",340,275},
    {4,"Çocuk","B Blok","1. Kat","B-1",360,110},
    {5,"Ortopedi","B Blok","2. Kat","Asansör B",480,220},
    {6,"Cerrahi","C Blok","2. Kat","C-2",560,95}
};
static const int EDGE_DEFS[11][3] = {{0,1,65},{0,2,45},{0,3,95},{1,2,55},{1,4,110},{2,3,70},{2,4,60},{3,5,85},{4,5,50},{4,6,90},{5,6,55}};

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_locations() {
    static char locBuf[1600];
    int off = 0;
    off = japp(locBuf, sizeof locBuf, off, "[");
    for (int i = 0; i < 7; i++) {
        char item[256];
        snprintf(item, sizeof item, "%s{\"id\":%d,\"name\":\"%s\",\"block\":\"%s\",\"floor\":\"%s\",\"note\":\"%s\",\"x\":%d,\"y\":%d}",
                 i ? "," : "", LOC_DEFS[i].id, LOC_DEFS[i].name, LOC_DEFS[i].block, LOC_DEFS[i].floor, LOC_DEFS[i].note, LOC_DEFS[i].x, LOC_DEFS[i].y);
        off = japp(locBuf, sizeof locBuf, off, item);
    }
    off = japp(locBuf, sizeof locBuf, off, "]");
    return locBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_edges() {
    static char edgeBuf[512];
    int off = 0;
    off = japp(edgeBuf, sizeof edgeBuf, off, "[");
    for (int i = 0; i < 11; i++) {
        char item[32];
        snprintf(item, sizeof item, "%s[%d,%d,%d]", i ? "," : "", EDGE_DEFS[i][0], EDGE_DEFS[i][1], EDGE_DEFS[i][2]);
        off = japp(edgeBuf, sizeof edgeBuf, off, item);
    }
    off = japp(edgeBuf, sizeof edgeBuf, off, "]");
    return edgeBuf;
}

static char faqBuf[16384];
static char descBuf[400];

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinic_desc(int idx) {
    if (idx < 0 || idx >= MAX_CLINICS) idx = 0;
    snprintf(descBuf, sizeof descBuf, "%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.", clinics[idx]);
    return descBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinic_faq(int idx) {
    if (idx < 0 || idx >= MAX_CLINICS) idx = 0;
    const char *name = clinics[idx];
    char desc[400];
    snprintf(desc, sizeof desc, "%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.", name);
    const char *scope = "Klinik muayene, tetkik koordinasyonu ve düzenli kontrol süreçleri yürütülür.";
    char q[7][200], b[7][900];
    snprintf(q[0], 200, "%s Nedir?", name);
    snprintf(q[1], 200, "%s Neye Bakar?", name);
    snprintf(q[2], 200, "%s Hastalıkları Nelerdir?", name);
    snprintf(q[3], 200, "%s Belirtileri Nelerdir?", name);
    snprintf(q[4], 200, "%s Tanı ve Testler Nelerdir?", name);
    snprintf(q[5], 200, "%s Tedavi Yöntemleri", name);
    snprintf(q[6], 200, "%s Sonrası Takip", name);
    snprintf(b[0], 900, "%s, %s Medeniyet Sağlık kampüsünde güncel tıbbi kılavuzlara ve multidisipliner hasta güvenliği standartlarına uygun olarak yapılandırılmıştır.", name, desc);
    snprintf(b[1], 900, "Birimimiz %s İlk muayenede ayrıntılı anamnez alınır, gerekli görülürse ilgili branşlarla konsültasyon planlanır.", scope);
    snprintf(b[2], 900, "%s kapsamında doğumsal, edinsel, enflamatuvar, metabolik ve dejeneratif tablolar ele alınır.", name);
    snprintf(b[3], 900, "Uzayan ağrı, fonksiyon kısıtlılığı, tekrarlayan şikayetler veya laboratuvar sapmaları %s değerlendirmesi gerektirir.", name);
    strcpy(b[4], "Tanı süreci fizik muayene bulgularının laboratuvar, görüntüleme ve klinik testlerle desteklenmesiyle ilerler.");
    strcpy(b[5], "Tedavi planı medikal yaklaşımlar, yaşam tarzı düzenlemeleri veya cerrahi seçeneklerle oluşturulur.");
    strcpy(b[6], "Tedavi veya işlem sonrasında düzenli kontrol randevuları ile iyileşme yanıtı ve olası nüks riskleri izlenir.");
    int off = 0, cap = (int)sizeof faqBuf;
    off = japp(faqBuf, cap, off, "[");
    for (int i = 0; i < 7; i++) {
        char hdr[48], eq[700], eb[1100];
        snprintf(hdr, sizeof hdr, "%s{\"id\":\"faq-%d\",\"num\":\"0%d\",\"q\":\"", i ? "," : "", i + 1, i + 1);
        jsonCopy(eq, sizeof eq, q[i]);
        jsonCopy(eb, sizeof eb, b[i]);
        off = japp(faqBuf, cap, off, hdr);
        off = japp(faqBuf, cap, off, eq);
        off = japp(faqBuf, cap, off, "\",\"p\":[\"");
        off = japp(faqBuf, cap, off, eb);
        off = japp(faqBuf, cap, off, "\"]}");
    }
    off = japp(faqBuf, cap, off, "]");
    return faqBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_featured_clinics() {
    static const int idxs[8] = {0,6,13,15,17,18,4,11};
    static const char *imgs[8] = {
        "img/images.jpeg","img/images (1).jpeg","img/images (2).jpeg","img/images.webp",
        "img/images (3).jpeg","img/images (4).jpeg","img/cocuk-cerrahisi-5db5605d137bf.jpg","img/images (5).jpeg"
    };
    static char featBuf[1200];
    int off = 0;
    off = japp(featBuf, sizeof featBuf, off, "[");
    for (int i = 0; i < 8; i++) {
        char item[256];
        snprintf(item, sizeof item, "%s{\"idx\":%d,\"img\":\"%s\"}", i ? "," : "", idxs[i], imgs[i]);
        off = japp(featBuf, sizeof featBuf, off, item);
    }
    off = japp(featBuf, sizeof featBuf, off, "]");
    return featBuf;
}

static int randSeeded = 0;
static char saltBuf[33];

EMSCRIPTEN_KEEPALIVE
const char* wasm_random_salt() {
    if (!randSeeded) { srand((unsigned)((uint32_t)time(NULL) ^ ((uint32_t)clock() * 2654435761u))); randSeeded = 1; }
    for (int i = 0; i < 32; i++) {
        int r = rand() & 15;
        saltBuf[i] = (char)(r < 10 ? '0' + r : 'a' + r - 10);
    }
    saltBuf[32] = '\0';
    return saltBuf;
}

/* ===================== Veri Yapisi Istatistikleri, Benchmark & Kenar Testleri ===================== */

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_ds_stats() {
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "\"avlCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countAVL(patientRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlHeight\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, height(patientRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"patientTrieNodes\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countTrieNodes(trieRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"catalogTrieNodes\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, countCatalogTrieNodes(catalogTrieRoot));
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"appointmentCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, appCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"onlineCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, onlineCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"undoDepth\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, undoStack.top + 1);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"redoDepth\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, redoStack.top + 1);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"fifoQueueCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, waitingQueue.count);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"minHeapCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, triageHeap.size);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"graphNodes\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, MAX_NODES);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"graphEdges\":11");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"doctorCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, doctorCount);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"clinicCount\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, MAX_CLINICS);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

static void benchMergeInts(int *arr, int *tmp, int l, int m, int r) {
    int i = l, j = m + 1, k = l;
    while (i <= m && j <= r) tmp[k++] = (arr[i] <= arr[j]) ? arr[i++] : arr[j++];
    while (i <= m) tmp[k++] = arr[i++];
    while (j <= r) tmp[k++] = arr[j++];
    for (int x = l; x <= r; x++) arr[x] = tmp[x];
}

static void benchMergeSortInts(int *arr, int *tmp, int l, int r) {
    if (l < r) {
        int m = l + (r - l) / 2;
        benchMergeSortInts(arr, tmp, l, m);
        benchMergeSortInts(arr, tmp, m + 1, r);
        benchMergeInts(arr, tmp, l, m, r);
    }
}

static int benchBinarySearchInt(const int *arr, int n, int target) {
    int l = 0, r = n - 1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (arr[m] == target) return m;
        if (arr[m] < target) l = m + 1;
        else r = m - 1;
    }
    return -1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_run_benchmarks(int n) {
    if (n < 100) n = 100;
    if (n > 2000) n = 2000;
    double scale = 1000.0 / (double)CLOCKS_PER_SEC;

    Patient *tmpRoot = NULL;
    clock_t t0 = clock();
    for (int i = 0; i < n; i++) {
        int id = ((i * 7919) % (n * 4)) + 1;
        tmpRoot = insertAVL(tmpRoot, id, "Test Hasta", 25 + (i % 50));
    }
    double avlInsMs = (double)(clock() - t0) * scale;
    int avlH = height(tmpRoot);

    t0 = clock();
    volatile int found = 0;
    for (int i = 0; i < n; i++) {
        int id = ((i * 7919) % (n * 4)) + 1;
        if (searchAVL(tmpRoot, id) != NULL) found++;
    }
    double avlSearchMs = (double)(clock() - t0) * scale;

    t0 = clock();
    for (int i = 0; i < n; i++) {
        int id = ((i * 7919) % (n * 4)) + 1;
        tmpRoot = deleteAVL(tmpRoot, id);
    }
    double avlDelMs = (double)(clock() - t0) * scale;
    freeAVL(tmpRoot);

    TrieNode *tmpTrie = createTrieNode();
    char buf[32];
    t0 = clock();
    for (int i = 0; i < n; i++) {
        snprintf(buf, sizeof buf, "hasta %c%c%d", 'a' + (i % 26), 'a' + ((i / 26) % 26), i);
        trieInsert(tmpTrie, buf, i + 1);
    }
    double trieInsMs = (double)(clock() - t0) * scale;

    t0 = clock();
    for (int i = 0; i < n; i++) {
        TrieNode *cur = tmpTrie;
        const char *q = "hasta a";
        for (int k = 0; q[k] && cur; k++) {
            int idx = charToIdx(q[k]);
            cur = (idx >= 0) ? cur->children[idx] : NULL;
        }
        if (cur) found++;
    }
    double trieSearchMs = (double)(clock() - t0) * scale;
    freeTrie(tmpTrie);

    Doctor *dArr = (Doctor*)malloc(sizeof(Doctor) * (size_t)n);
    int *mArr = (int*)malloc(sizeof(int) * (size_t)n);
    int *mTmp = (int*)malloc(sizeof(int) * (size_t)n);
    for (int i = 0; i < n; i++) {
        dArr[i].docId = i + 1;
        dArr[i].clinicIndex = i % MAX_CLINICS;
        dArr[i].seniority = (i * 37 + 13) % 40;
        snprintf(dArr[i].name, sizeof dArr[i].name, "Dr %d", i);
        mArr[i] = (i * 104729) % (n * 10);
    }

    t0 = clock();
    quickSortDoctors(dArr, 0, n - 1);
    double quickMs = (double)(clock() - t0) * scale;

    t0 = clock();
    benchMergeSortInts(mArr, mTmp, 0, n - 1);
    double mergeMs = (double)(clock() - t0) * scale;

    t0 = clock();
    for (int i = 0; i < n; i++) {
        if (benchBinarySearchInt(mArr, n, mArr[i]) >= 0) found++;
    }
    double binSearchMs = (double)(clock() - t0) * scale;

    free(dArr); free(mArr); free(mTmp);

    static Stack bStack;
    static Queue bQueue;
    static MinHeap bHeap;
    int cap = n < MAX_RECORDS ? n : MAX_RECORDS;

    t0 = clock();
    initStack(&bStack);
    Action a = {"ADD", {1, 1, "K", "D", "01/01/2026", 900}};
    for (int i = 0; i < cap; i++) push(&bStack, a);
    for (int i = 0; i < cap; i++) pop(&bStack);
    double stackMs = (double)(clock() - t0) * scale;

    t0 = clock();
    initQueue(&bQueue);
    QueueItem qi = {1, "H", "K", 1, 0};
    for (int i = 0; i < cap; i++) enqueue(&bQueue, qi);
    for (int i = 0; i < cap; i++) dequeue(&bQueue, &qi);
    double queueMs = (double)(clock() - t0) * scale;

    t0 = clock();
    initMinHeap(&bHeap);
    for (int i = 0; i < cap; i++) {
        qi.priority = 1 + (i % 5);
        qi.seq = 0;
        heapPush(&bHeap, qi);
    }
    for (int i = 0; i < cap; i++) heapPop(&bHeap, &qi);
    double heapMs = (double)(clock() - t0) * scale;

    t0 = clock();
    for (int i = 0; i < 1000; i++) wasm_shortest_path_dijkstra(0, 6);
    double dijkstraMs = (double)(clock() - t0) * scale;

    t0 = clock();
    for (int i = 0; i < 1000; i++) wasm_shortest_path_bfs(0, 6);
    double bfsMs = (double)(clock() - t0) * scale;

    (void)found;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"n\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, n);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlHeight\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, avlH);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlInsertMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, avlInsMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlSearchMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, avlSearchMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"avlDeleteMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, avlDelMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"trieInsertMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, trieInsMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"trieSearchMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, trieSearchMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"quickSortMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, quickMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"mergeSortMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, mergeMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"binarySearchMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, binSearchMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"stackOpsMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, stackMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"queueOpsMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, queueMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"minHeapOpsMs\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, heapMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"dijkstra1000Ms\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, dijkstraMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"bfs1000Ms\":"); off = jappDouble(jsonBuffer, JSON_BUF_CAP, off, bfsMs);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_run_edge_tests() {
    int passed = 0, total = 6;
    Stack ts; initStack(&ts);
    int c1 = (strcmp(pop(&ts).type, "NONE") == 0);
    if (c1) passed++;

    Queue tq; initQueue(&tq); QueueItem dummy;
    int c2 = (dequeue(&tq, &dummy) == 0);
    if (c2) passed++;

    MinHeap th; initMinHeap(&th);
    QueueItem a1 = {1, "A", "K", 3, 0}, a2 = {2, "B", "K", 1, 0}, a3 = {3, "C", "K", 2, 0};
    heapPush(&th, a1); heapPush(&th, a2); heapPush(&th, a3);
    QueueItem o1, o2, o3;
    heapPop(&th, &o1); heapPop(&th, &o2); heapPop(&th, &o3);
    int c3 = (o1.priority == 1 && o2.priority == 2 && o3.priority == 3);
    if (c3) passed++;

    Patient *tr = NULL;
    for (int i = 1; i <= 15; i++) tr = insertAVL(tr, i, "P", 20);
    tr = deleteAVL(tr, 999);
    int c4 = (height(tr) <= 5 && countAVL(tr) == 15);
    freeAVL(tr);
    if (c4) passed++;

    char n1[64], n2[64];
    normalizeTurkishAscii("Çağrı Şahin", n1, sizeof n1);
    normalizeTurkishAscii("cagri sahin", n2, sizeof n2);
    int c5 = (strcmp(n1, n2) == 0);
    if (c5) passed++;

    const char *badPath = wasm_shortest_path_dijkstra(-1, 99);
    int c6 = (strstr(badPath, "\"distance\":-1") != NULL);
    if (c6) passed++;

    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"passed\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, passed);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"total\":"); off = jappInt(jsonBuffer, JSON_BUF_CAP, off, total);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"cases\":[");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"name\":\"Bos Stack Pop\",\"ok\":"); off = japp(jsonBuffer, JSON_BUF_CAP, off, c1 ? "true}" : "false}");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",{\"name\":\"Bos Queue Dequeue\",\"ok\":"); off = japp(jsonBuffer, JSON_BUF_CAP, off, c2 ? "true}" : "false}");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",{\"name\":\"Min-Heap Oncelik Sirasi\",\"ok\":"); off = japp(jsonBuffer, JSON_BUF_CAP, off, c3 ? "true}" : "false}");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",{\"name\":\"AVL Denge & Olmayan Kayit Silme\",\"ok\":"); off = japp(jsonBuffer, JSON_BUF_CAP, off, c4 ? "true}" : "false}");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",{\"name\":\"Turkce Trie Normalizasyonu\",\"ok\":"); off = japp(jsonBuffer, JSON_BUF_CAP, off, c5 ? "true}" : "false}");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",{\"name\":\"Gecersiz Graf Dugumu\",\"ok\":"); off = japp(jsonBuffer, JSON_BUF_CAP, off, c6 ? "true}" : "false}");
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]}");
    return jsonBuffer;
}

/* ===================== Doktora Ozel Calisma Takvimi & Rol Kontrolu ===================== */

static unsigned int doc_rng_next(unsigned int *state) {
    *state = (*state * 1664525u) + 1013904223u;
    return *state;
}

static void doc_fill_range(int *dst, int *count, int start_hhmm, int end_hhmm, int step_min, unsigned int *rng) {
    *count = 0;
    int cur = (start_hhmm / 100) * 60 + (start_hhmm % 100);
    int end = (end_hhmm / 100) * 60 + (end_hhmm % 100);
    while (cur <= end && *count < MAX_DOC_SLOTS) {
        if ((doc_rng_next(rng) % 6u) != 0u) {
            dst[(*count)++] = (cur / 60) * 100 + (cur % 60);
        }
        cur += step_min;
    }
}

static int find_doctor_meta(const char *doctorName, int *outClinicIdx) {
    if (!doctorName) return 0;
    for (int i = 0; i < doctorCount; i++) {
        if (strcmp(doctors[i].name, doctorName) == 0) {
            if (outClinicIdx) *outClinicIdx = doctors[i].clinicIndex;
            return doctors[i].docId;
        }
    }
    return 0;
}

static DocSchedule* get_or_create_doc_schedule(int docId, int clinicIdx) {
    for (int i = 0; i < docScheduleCount; i++) {
        if (docSchedules[i].docId == docId) return &docSchedules[i];
    }
    if (docScheduleCount >= MAX_DOCTORS) return NULL;

    DocSchedule *s = &docSchedules[docScheduleCount++];
    memset(s, 0, sizeof(*s));
    s->docId = docId;
    s->offDays[0] = 1; /* Pazar kapali */

    unsigned int rng = (unsigned int)(docId * 2654435761u) ^ (unsigned int)((clinicIdx + 1) * 977u);
    int profile = (int)(doc_rng_next(&rng) % 4u);

    if (profile == 0) {
        doc_fill_range(s->morningSlots, &s->morningCount, 900, 1200, 30, &rng);
        s->offDays[6] = 1;
    } else if (profile == 1) {
        doc_fill_range(s->afternoonSlots, &s->afternoonCount, 1300, 1630, 30, &rng);
    } else if (profile == 2) {
        doc_fill_range(s->morningSlots, &s->morningCount, 1000, 1130, 30, &rng);
        doc_fill_range(s->afternoonSlots, &s->afternoonCount, 1200, 1400, 30, &rng);
        s->offDays[3] = 1;
    } else {
        int mStart = (doc_rng_next(&rng) % 2u) ? 830 : 930;
        int aEnd   = (doc_rng_next(&rng) % 2u) ? 1530 : 1630;
        doc_fill_range(s->morningSlots, &s->morningCount, mStart, 1130, 30, &rng);
        doc_fill_range(s->afternoonSlots, &s->afternoonCount, 1330, aEnd, 30, &rng);
    }
    s->seeded = 1;
    return s;
}

EMSCRIPTEN_KEEPALIVE
int wasm_set_doctor_schedule_csv(int docId, const char *morningCsv, const char *afternoonCsv, const char *offMask) {
    int clinicIdx = 0;
    for (int i = 0; i < doctorCount; i++) {
        if (doctors[i].docId == docId) { clinicIdx = doctors[i].clinicIndex; break; }
    }
    DocSchedule *s = get_or_create_doc_schedule(docId, clinicIdx);
    if (!s) return 0;

    s->morningCount = 0;
    if (morningCsv && morningCsv[0]) {
        char tmp[256];
        snprintf(tmp, sizeof tmp, "%s", morningCsv);
        for (char *tok = strtok(tmp, ","); tok && s->morningCount < MAX_DOC_SLOTS; tok = strtok(NULL, ",")) {
            int v = atoi(tok);
            if (v > 0) s->morningSlots[s->morningCount++] = v;
        }
    }

    s->afternoonCount = 0;
    if (afternoonCsv && afternoonCsv[0]) {
        char tmp[256];
        snprintf(tmp, sizeof tmp, "%s", afternoonCsv);
        for (char *tok = strtok(tmp, ","); tok && s->afternoonCount < MAX_DOC_SLOTS; tok = strtok(NULL, ",")) {
            int v = atoi(tok);
            if (v > 0) s->afternoonSlots[s->afternoonCount++] = v;
        }
    }

    for (int i = 0; i < 7; i++) s->offDays[i] = (offMask && offMask[i] == '1') ? 1 : 0;
    s->offDays[0] = 1;
    s->seeded = 1;
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctor_schedule_json(const char *doctorName, const char *dateISO, int dayOfWeek) {
    int clinicIdx = 0;
    int docId = find_doctor_meta(doctorName, &clinicIdx);
    DocSchedule *s = docId ? get_or_create_doc_schedule(docId, clinicIdx) : NULL;
    if (!s) return "{\"off\":1,\"morning\":[],\"afternoon\":[]}";

    int isOff = (dayOfWeek >= 0 && dayOfWeek < 7) ? s->offDays[dayOfWeek] : 0;
    int off = 0;
    off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"docId\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, docId);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"off\":");
    off = jappInt(jsonBuffer, JSON_BUF_CAP, off, isOff);
    off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"morning\":[");

    int first = 1;
    for (int i = 0; i < s->morningCount && !isOff; i++) {
        char hhmm[8];
        snprintf(hhmm, sizeof hhmm, "%02d:%02d", s->morningSlots[i] / 100, s->morningSlots[i] % 100);
        int booked = slotBookedInternal(doctorName, dateISO ? dateISO : "", hhmm);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"slot\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, s->morningSlots[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"hhmm\":\"");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, hhmm);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"booked\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, booked);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }

    off = japp(jsonBuffer, JSON_BUF_CAP, off, "],\"afternoon\":[");
    first = 1;
    for (int i = 0; i < s->afternoonCount && !isOff; i++) {
        char hhmm[8];
        snprintf(hhmm, sizeof hhmm, "%02d:%02d", s->afternoonSlots[i] / 100, s->afternoonSlots[i] % 100);
        int booked = slotBookedInternal(doctorName, dateISO ? dateISO : "", hhmm);
        if (!first) off = japp(jsonBuffer, JSON_BUF_CAP, off, ",");
        first = 0;
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "{\"slot\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, s->afternoonSlots[i]);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, ",\"hhmm\":\"");
        off = japp(jsonBuffer, JSON_BUF_CAP, off, hhmm);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "\",\"booked\":");
        off = jappInt(jsonBuffer, JSON_BUF_CAP, off, booked);
        off = japp(jsonBuffer, JSON_BUF_CAP, off, "}");
    }

    off = japp(jsonBuffer, JSON_BUF_CAP, off, "]}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_login_role_conflict(const char *expectedRole, const char *email) {
    if (!expectedRole || !email || !email[0]) return 1;
    int isAdm = (adminAcc.exists && strEqCI(adminAcc.email, email));
    int isDoc = 0;
    int isUsr = 0;
    for (int i = 0; i < docAuthCount; i++) {
        if (strEqCI(docAuths[i].email, email)) { isDoc = 1; break; }
    }
    for (int i = 0; i < accountCount; i++) {
        if (strEqCI(accounts[i].email, email)) { isUsr = 1; break; }
    }
    if (strcmp(expectedRole, "user") == 0 && (isDoc || isAdm)) return 1;
    if (strcmp(expectedRole, "admin") == 0 && (isDoc || isUsr)) return 1;
    if (strcmp(expectedRole, "doctor") == 0 && (isAdm || isUsr)) return 1;
    return 0;
}