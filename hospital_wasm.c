#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <emscripten.h>

#define MAX_RECORDS 100
#define MAX_CLINICS 21
#define MAX_DOCTORS 49

typedef struct Patient {
    int id;
    char name[50];
    int age;
    struct Patient *left;
    struct Patient *right;
    int height;
} Patient;

typedef struct Appointment {
    int appId;
    int patientId;
    char clinic[60];
    char doctor[60];
    char date[15];
    int timeSlot;
} Appointment;

typedef struct Doctor {
    int docId;
    int clinicIndex;
    char name[60];
    int seniority;
} Doctor;

typedef struct Action {
    char type[15];
    Appointment app;
} Action;

typedef struct Stack {
    Action items[MAX_RECORDS];
    int top;
} Stack;

Patient *patientRoot = NULL;
Appointment appointments[MAX_RECORDS];
int appCount = 0;
Stack undoStack;
char jsonBuffer[65536];

const char *clinics[MAX_CLINICS] = {
    "Agiz ve Dis Hastaliklari",
    "Anesteziyoloji ve Reanimasyon",
    "Beslenme ve Diyetetik",
    "Beyin ve Sinir Cerrahisi",
    "Cocuk Cerrahi",
    "Cocuk Sagligi ve Hastaliklari",
    "Dahiliye (Ic Hastaliklari)",
    "Deri ve Zuhrevi Hastaliklari",
    "Enfeksiyon Hastaliklari ve Klinik Mikrobiyoloji",
    "Eriskin Ruh Sagligi ve Hastaliklari",
    "Fizik Tedavi ve Rehabilitasyon",
    "Genel Cerrahi",
    "Gogus Hastaliklari",
    "Goz Hastaliklari",
    "Kadin Hastaliklari ve Dogum",
    "Kardiyoloji",
    "Kulak Burun Bogaz Hastaliklari",
    "Noroloji",
    "Ortopedi ve Travmatoloji",
    "Plastik ve Rekonstruktif Cerrahi",
    "Uroloji"
};

Doctor doctors[MAX_DOCTORS] = {
    {101, 0, "Dt. Selin Aydin", 6}, {102, 0, "Prof. Dr. Kerem Yildiz", 18},
    {103, 1, "Uzm. Dr. Burak Kaya", 9}, {104, 1, "Doc. Dr. Deniz Arslan", 15},
    {105, 2, "Dyt. Elif Celik", 4}, {106, 2, "Uzm. Dyt. Mert Ozturk", 11},
    {107, 3, "Op. Dr. Hakan Demir", 8}, {108, 3, "Prof. Dr. Ahmet Yilmaz", 24}, {109, 3, "Doc. Dr. Ece Sahin", 16},
    {110, 4, "Op. Dr. Emre Koc", 10}, {111, 4, "Prof. Dr. Zeynep Aksoy", 21},
    {112, 5, "Uzm. Dr. Ayse Kurt", 7}, {113, 5, "Prof. Dr. Mustafa Ozkan", 22}, {114, 5, "Doc. Dr. Gizem Yilmaz", 13},
    {115, 6, "Uzm. Dr. Ali Vural", 5}, {116, 6, "Prof. Dr. Fatma Karahan", 20}, {117, 6, "Doc. Dr. Onur Tas", 14},
    {118, 7, "Uzm. Dr. Ceren Bulut", 6}, {119, 7, "Doc. Dr. Serkan Dogan", 15},
    {120, 8, "Uzm. Dr. Tuba Erdem", 8}, {121, 8, "Prof. Dr. Ismail Keskin", 19},
    {122, 9, "Uzm. Dr. Melis Acar", 7}, {123, 9, "Prof. Dr. Kemal Polat", 23},
    {124, 10, "Uzm. Dr. Sinan Cetin", 9}, {125, 10, "Doc. Dr. Pinar Yavuz", 14},
    {126, 11, "Op. Dr. Volkan Tekin", 11}, {127, 11, "Prof. Dr. Hasan Bozkurt", 25}, {128, 11, "Doc. Dr. Esra Kaplan", 17},
    {129, 12, "Uzm. Dr. Gamze Tuncer", 6}, {130, 12, "Prof. Dr. Omer Faruk Sen", 18},
    {131, 13, "Op. Dr. Berkay Yalcin", 8}, {132, 13, "Prof. Dr. Nilufer Uysal", 21}, {133, 13, "Doc. Dr. Kaan Gunes", 12},
    {134, 14, "Op. Dr. Derya Korkmaz", 10}, {135, 14, "Prof. Dr. Sibel Ozdemir", 22},
    {136, 15, "Uzm. Dr. Tarik Avci", 7}, {137, 15, "Prof. Dr. Mehmet Eren", 26}, {138, 15, "Doc. Dr. Busra Cinar", 15},
    {139, 16, "Op. Dr. Yunus Emre Kilic", 9}, {140, 16, "Prof. Dr. Levent Sari", 19},
    {141, 17, "Uzm. Dr. Irem Ak", 5}, {142, 17, "Prof. Dr. Cengizhan Kara", 20},
    {143, 18, "Op. Dr. Gokhan Yuksel", 10}, {144, 18, "Prof. Dr. Erhan Yildirim", 23}, {145, 18, "Doc. Dr. Ugur Aslan", 16},
    {146, 19, "Op. Dr. Nazli Soylu", 8}, {147, 19, "Prof. Dr. Koray Bayrak", 17},
    {148, 20, "Op. Dr. Furkan Duman", 6}, {149, 20, "Prof. Dr. Orhan Guler", 21}
};

// --- Quick Sort (Doktor Kidem) ---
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

// --- AVL Tree ---
int maxVal(int a, int b) { return (a > b) ? a : b; }
int height(Patient *n) { return (n == NULL) ? 0 : n->height; }

Patient* createPatient(int id, const char *name, int age) {
    Patient* node = (Patient*)malloc(sizeof(Patient));
    node->id = id;
    strncpy(node->name, name, 49);
    node->name[49] = '\0';
    node->age = age;
    node->left = NULL;
    node->right = NULL;
    node->height = 1;
    return node;
}

Patient* rightRotate(Patient *y) {
    Patient *x = y->left;
    Patient *T2 = x->right;
    x->right = y; y->left = T2;
    y->height = maxVal(height(y->left), height(y->right)) + 1;
    x->height = maxVal(height(x->left), height(x->right)) + 1;
    return x;
}

Patient* leftRotate(Patient *x) {
    Patient *y = x->right;
    Patient *T2 = y->left;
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
            if (temp == NULL) { temp = root; root = NULL; }
            else *root = *temp;
            free(temp);
        } else {
            Patient *temp = minValueNode(root->right);
            root->id = temp->id;
            strcpy(root->name, temp->name);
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

void inorderToJson(Patient *root, int *first) {
    if (root != NULL) {
        inorderToJson(root->left, first);
        if (!(*first)) strcat(jsonBuffer, ",");
        *first = 0;
        char item[256];
        sprintf(item, "{\"id\":%d,\"name\":\"%s\",\"age\":%d}", root->id, root->name, root->age);
        strcat(jsonBuffer, item);
        inorderToJson(root->right, first);
    }
}

// --- Stack ---
void initStack(Stack *s) { s->top = -1; }
void push(Stack *s, Action act) {
    if (s->top < MAX_RECORDS - 1) s->items[++(s->top)] = act;
}
Action pop(Stack *s) {
    Action empty = {"NONE", {0, 0, "", "", "", 0}};
    if (s->top == -1) return empty;
    return s->items[(s->top)--];
}

// --- Merge Sort & Binary Search ---
void merge(Appointment arr[], int l, int m, int r) {
    int n1 = m - l + 1, n2 = r - m;
    Appointment L[MAX_RECORDS], R[MAX_RECORDS];
    for (int i = 0; i < n1; i++) L[i] = arr[l + i];
    for (int j = 0; j < n2; j++) R[j] = arr[m + 1 + j];
    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) {
        if (L[i].appId <= R[j].appId) arr[k++] = L[i++];
        else arr[k++] = R[j++];
    }
    while (i < n1) arr[k++] = L[i++];
    while (j < n2) arr[k++] = R[j++];
}

void mergeSortAppointments(Appointment arr[], int l, int r) {
    if (l < r) {
        int m = l + (r - l) / 2;
        mergeSortAppointments(arr, l, m);
        mergeSortAppointments(arr, m + 1, r);
        merge(arr, l, m, r);
    }
}

int binarySearchAppointment(Appointment arr[], int l, int r, int targetId) {
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (arr[m].appId == targetId) return m;
        if (arr[m].appId < targetId) l = m + 1;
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

// ==========================================
// JAVASCRIPT TARAFINDAN CAGIRILAN API'LER
// ==========================================

EMSCRIPTEN_KEEPALIVE
void wasm_init() {
    initStack(&undoStack);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinics() {
    strcpy(jsonBuffer, "[");
    for (int i = 0; i < MAX_CLINICS; i++) {
        if (i > 0) strcat(jsonBuffer, ",");
        strcat(jsonBuffer, "\"");
        strcat(jsonBuffer, clinics[i]);
        strcat(jsonBuffer, "\"");
    }
    strcat(jsonBuffer, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_by_clinic(int clinicIdx) {
    Doctor deptDocs[10];
    int count = 0;
    for (int i = 0; i < MAX_DOCTORS; i++) {
        if (doctors[i].clinicIndex == clinicIdx) {
            deptDocs[count++] = doctors[i];
        }
    }
    if (count > 1) quickSortDoctors(deptDocs, 0, count - 1);

    strcpy(jsonBuffer, "[");
    for (int i = 0; i < count; i++) {
        if (i > 0) strcat(jsonBuffer, ",");
        char item[256];
        sprintf(item, "{\"id\":%d,\"name\":\"%s\",\"seniority\":%d}", deptDocs[i].docId, deptDocs[i].name, deptDocs[i].seniority);
        strcat(jsonBuffer, item);
    }
    strcat(jsonBuffer, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_patient(int id, const char* name, int age) {
    if (searchAVL(patientRoot, id) != NULL) return 0; // Ayni ID var
    patientRoot = insertAVL(patientRoot, id, name, age);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_patient(int id) {
    if (searchAVL(patientRoot, id) == NULL) return 0;
    patientRoot = deleteAVL(patientRoot, id);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_patients() {
    strcpy(jsonBuffer, "[");
    int first = 1;
    inorderToJson(patientRoot, &first);
    strcat(jsonBuffer, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_appointment(int appId, int patientId, const char* clinic, const char* doctor, const char* date, int timeSlot) {
    if (appCount >= MAX_RECORDS) return -2;
    if (searchAVL(patientRoot, patientId) == NULL) return -1; // Hasta yok
    for (int i = 0; i < appCount; i++) {
        if (strcmp(appointments[i].clinic, clinic) == 0 &&
            strcmp(appointments[i].doctor, doctor) == 0 &&
            strcmp(appointments[i].date, date) == 0 &&
            appointments[i].timeSlot == timeSlot) {
            return -3; // Saat dolu
        }
    }
    Appointment a;
    a.appId = appId;
    a.patientId = patientId;
    strncpy(a.clinic, clinic, 59); a.clinic[59] = '\0';
    strncpy(a.doctor, doctor, 59); a.doctor[59] = '\0';
    strncpy(a.date, date, 14); a.date[14] = '\0';
    a.timeSlot = timeSlot;

    appointments[appCount++] = a;
    Action act = {"ADD", a};
    push(&undoStack, act);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_appointment(int appId) {
    Appointment removed;
    if (removeAppointmentById(appId, &removed)) {
        Action act = {"DELETE", removed};
        push(&undoStack, act);
        return 1;
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_undo() {
    Action last = pop(&undoStack);
    if (strcmp(last.type, "ADD") == 0) {
        return removeAppointmentById(last.app.appId, NULL) ? 1 : 0;
    } else if (strcmp(last.type, "DELETE") == 0) {
        if (appCount < MAX_RECORDS) {
            appointments[appCount++] = last.app;
            return 2;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_appointments_sorted() {
    if (appCount > 1) mergeSortAppointments(appointments, 0, appCount - 1);
    strcpy(jsonBuffer, "[");
    for (int i = 0; i < appCount; i++) {
        if (i > 0) strcat(jsonBuffer, ",");
        Patient *p = searchAVL(patientRoot, appointments[i].patientId);
        const char *pName = p ? p->name : "Bilinmeyen";
        char item[512];
        sprintf(item, "{\"appId\":%d,\"patientId\":%d,\"patientName\":\"%s\",\"clinic\":\"%s\",\"doctor\":\"%s\",\"date\":\"%s\",\"timeSlot\":%d}",
                appointments[i].appId, appointments[i].patientId, pName,
                appointments[i].clinic, appointments[i].doctor,
                appointments[i].date, appointments[i].timeSlot);
        strcat(jsonBuffer, item);
    }
    strcat(jsonBuffer, "]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_search_appointment(int targetId) {
    if (appCount == 0) return -1;
    mergeSortAppointments(appointments, 0, appCount - 1);
    return binarySearchAppointment(appointments, 0, appCount - 1, targetId);
}
