#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <stdint.h>
#include <time.h>
#include <emscripten.h>

#define MAX_RECORDS 100
#define MAX_CLINICS 21
#define MAX_DOCTORS 100
#define MAX_DOC_AUTH 150
#define PBKDF2_ITER 120000
#define MAX_NODES 7
#define INF 1000000000
#define ALPHABET_SIZE 27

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

typedef struct QueueItem {
    int patientId;
    char name[50];
    char clinic[60];
    int priority;
} QueueItem;

typedef struct Queue {
    QueueItem items[MAX_RECORDS];
    int front;
    int rear;
    int count;
} Queue;

typedef struct TrieNode {
    struct TrieNode *children[ALPHABET_SIZE];
    int isEnd;
    int patientId;
} TrieNode;

Patient *patientRoot=NULL;
Appointment appointments[MAX_RECORDS];
int appCount=0;
Stack undoStack;
Stack redoStack;
Queue waitingQueue;
TrieNode *trieRoot=NULL;
char jsonBuffer[65536];

typedef struct OnlineApp {
    int appId;
    char clinic[60];
    char doctor[60];
    char dateISO[12];
    char day[40];
    char time[8];
    char patientName[50];
    char tc[16];
} OnlineApp;
OnlineApp onlineApps[MAX_RECORDS];
int onlineCount=0;

typedef struct UserAccount {
    char name[50];
    char email[80];
    char salt[33];
    char hash[65];
} UserAccount;
UserAccount accounts[MAX_RECORDS];
int accountCount=0;

typedef struct AdminAccount {
    int exists;
    char email[80];
    char salt[33];
    char hash[65];
} AdminAccount;
AdminAccount adminAcc={0,"","",""};

typedef struct DocAuth {
    int docId;
    char email[80];
    char salt[33];
    char hash[65];
} DocAuth;
DocAuth docAuths[MAX_DOC_AUTH];
int docAuthCount=0;

const char *clinics[MAX_CLINICS]={
    "Agiz ve Dis Hastaliklari",
    "Anesteziyoloji ve Reanimasyon",
    "Beslenme ve Diyetetik",
    "Beyin ve Sinir Cerrahisi",
    "Cocuk Cerrahisi",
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

Doctor doctors[MAX_DOCTORS]={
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

int doctorCount=49;

const char *nodeNames[MAX_NODES]={
    "Ana Giriş",
    "Acil Servis",
    "Dahiliye",
    "MR / BT",
    "Çocuk",
    "Ortopedi",
    "Cerrahi"
};

int graph[MAX_NODES][MAX_NODES]={
    {0,65,45,95,0,0,0},
    {65,0,55,0,110,0,0},
    {45,55,0,70,60,0,0},
    {95,0,70,0,0,85,0},
    {0,110,60,0,0,50,90},
    {0,0,0,85,50,0,55},
    {0,0,0,0,90,55,0}
};

int partitionDoctors(Doctor arr[],int low,int high){
    int pivot=arr[high].seniority;
    int i=low-1;
    for(int j=low;j<high;j++){
        if(arr[j].seniority>pivot){
            i++;
            Doctor t=arr[i];arr[i]=arr[j];arr[j]=t;
        }
    }
    Doctor t=arr[i+1];arr[i+1]=arr[high];arr[high]=t;
    return i+1;
}

void quickSortDoctors(Doctor arr[],int low,int high){
    if(low<high){
        int pi=partitionDoctors(arr,low,high);
        quickSortDoctors(arr,low,pi-1);
        quickSortDoctors(arr,pi+1,high);
    }
}

int maxVal(int a,int b){return (a>b)?a:b;}
int height(Patient *n){return (n==NULL)?0:n->height;}

Patient* createPatient(int id,const char *name,int age){
    Patient *node=(Patient*)malloc(sizeof(Patient));
    node->id=id;
    strncpy(node->name,name,49);
    node->name[49]='\0';
    node->age=age;
    node->left=NULL;
    node->right=NULL;
    node->height=1;
    return node;
}

Patient* rightRotate(Patient *y){
    Patient *x=y->left;
    Patient *T2=x->right;
    x->right=y;y->left=T2;
    y->height=maxVal(height(y->left),height(y->right))+1;
    x->height=maxVal(height(x->left),height(x->right))+1;
    return x;
}

Patient* leftRotate(Patient *x){
    Patient *y=x->right;
    Patient *T2=y->left;
    y->left=x;x->right=T2;
    x->height=maxVal(height(x->left),height(x->right))+1;
    y->height=maxVal(height(y->left),height(y->right))+1;
    return y;
}

int getBalance(Patient *n){return (n==NULL)?0:height(n->left)-height(n->right);}

Patient* insertAVL(Patient *node,int id,const char *name,int age){
    if(node==NULL)return createPatient(id,name,age);
    if(id<node->id)node->left=insertAVL(node->left,id,name,age);
    else if(id>node->id)node->right=insertAVL(node->right,id,name,age);
    else return node;
    node->height=1+maxVal(height(node->left),height(node->right));
    int balance=getBalance(node);
    if(balance>1&&id<node->left->id)return rightRotate(node);
    if(balance<-1&&id>node->right->id)return leftRotate(node);
    if(balance>1&&id>node->left->id){
        node->left=leftRotate(node->left);
        return rightRotate(node);
    }
    if(balance<-1&&id<node->right->id){
        node->right=rightRotate(node->right);
        return leftRotate(node);
    }
    return node;
}

Patient* searchAVL(Patient *root,int id){
    if(root==NULL||root->id==id)return root;
    if(id<root->id)return searchAVL(root->left,id);
    return searchAVL(root->right,id);
}

Patient* minValueNode(Patient *node){
    Patient *current=node;
    while(current->left!=NULL)current=current->left;
    return current;
}

Patient* deleteAVL(Patient *root,int id){
    if(root==NULL)return root;
    if(id<root->id)root->left=deleteAVL(root->left,id);
    else if(id>root->id)root->right=deleteAVL(root->right,id);
    else{
        if((root->left==NULL)||(root->right==NULL)){
            Patient *temp=root->left?root->left:root->right;
            if(temp==NULL){temp=root;root=NULL;}
            else *root=*temp;
            free(temp);
        }else{
            Patient *temp=minValueNode(root->right);
            root->id=temp->id;
            strcpy(root->name,temp->name);
            root->age=temp->age;
            root->right=deleteAVL(root->right,temp->id);
        }
    }
    if(root==NULL)return root;
    root->height=1+maxVal(height(root->left),height(root->right));
    int balance=getBalance(root);
    if(balance>1&&getBalance(root->left)>=0)return rightRotate(root);
    if(balance>1&&getBalance(root->left)<0){
        root->left=leftRotate(root->left);
        return rightRotate(root);
    }
    if(balance<-1&&getBalance(root->right)<=0)return leftRotate(root);
    if(balance<-1&&getBalance(root->right)>0){
        root->right=rightRotate(root->right);
        return leftRotate(root);
    }
    return root;
}

void inorderToJson(Patient *root,int *first){
    if(root!=NULL){
        inorderToJson(root->left,first);
        if(!(*first))strcat(jsonBuffer,",");
        *first=0;
        char item[256];
        sprintf(item,"{\"id\":%d,\"name\":\"%s\",\"age\":%d}",root->id,root->name,root->age);
        strcat(jsonBuffer,item);
        inorderToJson(root->right,first);
    }
}

void initStack(Stack *s){s->top=-1;}
void push(Stack *s,Action act){
    if(s->top<MAX_RECORDS-1)s->items[++(s->top)]=act;
}
Action pop(Stack *s){
    Action empty={"NONE",{0,0,"","","",0}};
    if(s->top==-1)return empty;
    return s->items[(s->top)--];
}

void initQueue(Queue *q){
    q->front=0;
    q->rear=-1;
    q->count=0;
}

int enqueue(Queue *q,QueueItem item){
    if(q->count>=MAX_RECORDS)return 0;
    q->rear=(q->rear+1)%MAX_RECORDS;
    q->items[q->rear]=item;
    q->count++;
    return 1;
}

int dequeue(Queue *q,QueueItem *out){
    if(q->count<=0)return 0;
    *out=q->items[q->front];
    q->front=(q->front+1)%MAX_RECORDS;
    q->count--;
    return 1;
}

int charToIdx(char c){
    if(c==' ')return 26;
    c=(char)tolower((unsigned char)c);
    if(c>='a'&&c<='z')return c-'a';
    return -1;
}

TrieNode* createTrieNode(){
    TrieNode *n=(TrieNode*)calloc(1,sizeof(TrieNode));
    n->isEnd=0;
    n->patientId=-1;
    return n;
}

void trieInsert(TrieNode *root,const char *name,int patientId){
    TrieNode *cur=root;
    for(int i=0;name[i]!='\0';i++){
        int idx=charToIdx(name[i]);
        if(idx<0)continue;
        if(cur->children[idx]==NULL)cur->children[idx]=createTrieNode();
        cur=cur->children[idx];
    }
    cur->isEnd=1;
    cur->patientId=patientId;
}

void collectTriePatients(TrieNode *node,int *first){
    if(node==NULL)return;
    if(node->isEnd){
        Patient *p=searchAVL(patientRoot,node->patientId);
        if(p!=NULL){
            if(!(*first))strcat(jsonBuffer,",");
            *first=0;
            char item[256];
            sprintf(item,"{\"id\":%d,\"name\":\"%s\",\"age\":%d}",p->id,p->name,p->age);
            strcat(jsonBuffer,item);
        }
    }
    for(int i=0;i<ALPHABET_SIZE;i++){
        if(node->children[i]!=NULL)collectTriePatients(node->children[i],first);
    }
}

void rebuildTrieFromAVL(Patient *root){
    if(root==NULL)return;
    trieInsert(trieRoot,root->name,root->id);
    rebuildTrieFromAVL(root->left);
    rebuildTrieFromAVL(root->right);
}

void freeTrie(TrieNode *node){
    if(node==NULL)return;
    for(int i=0;i<ALPHABET_SIZE;i++)freeTrie(node->children[i]);
    free(node);
}

void merge(Appointment arr[],int l,int m,int r){
    int n1=m-l+1,n2=r-m;
    Appointment L[MAX_RECORDS],R[MAX_RECORDS];
    for(int i=0;i<n1;i++)L[i]=arr[l+i];
    for(int j=0;j<n2;j++)R[j]=arr[m+1+j];
    int i=0,j=0,k=l;
    while(i<n1&&j<n2){
        if(L[i].appId<=R[j].appId)arr[k++]=L[i++];
        else arr[k++]=R[j++];
    }
    while(i<n1)arr[k++]=L[i++];
    while(j<n2)arr[k++]=R[j++];
}

void mergeSortAppointments(Appointment arr[],int l,int r){
    if(l<r){
        int m=l+(r-l)/2;
        mergeSortAppointments(arr,l,m);
        mergeSortAppointments(arr,m+1,r);
        merge(arr,l,m,r);
    }
}

int compareSlotKey(Appointment a,const char *clinic,const char *date,int timeSlot){
    int c=strcmp(a.clinic,clinic);
    if(c!=0)return c;
    int d=strcmp(a.date,date);
    if(d!=0)return d;
    return a.timeSlot-timeSlot;
}

void mergeSlot(Appointment arr[],int l,int m,int r){
    int n1=m-l+1,n2=r-m;
    Appointment L[MAX_RECORDS],R[MAX_RECORDS];
    for(int i=0;i<n1;i++)L[i]=arr[l+i];
    for(int j=0;j<n2;j++)R[j]=arr[m+1+j];
    int i=0,j=0,k=l;
    while(i<n1&&j<n2){
        if(compareSlotKey(L[i],R[j].clinic,R[j].date,R[j].timeSlot)<=0)arr[k++]=L[i++];
        else arr[k++]=R[j++];
    }
    while(i<n1)arr[k++]=L[i++];
    while(j<n2)arr[k++]=R[j++];
}

void mergeSortBySlot(Appointment arr[],int l,int r){
    if(l<r){
        int m=l+(r-l)/2;
        mergeSortBySlot(arr,l,m);
        mergeSortBySlot(arr,m+1,r);
        mergeSlot(arr,l,m,r);
    }
}

int binarySearchSlot(Appointment arr[],int l,int r,const char *clinic,const char *date,int timeSlot){
    while(l<=r){
        int m=l+(r-l)/2;
        int cmp=compareSlotKey(arr[m],clinic,date,timeSlot);
        if(cmp==0)return m;
        if(cmp<0)l=m+1;
        else r=m-1;
    }
    return -1;
}

int removeAppointmentById(int targetId,Appointment *removedOut){
    for(int i=0;i<appCount;i++){
        if(appointments[i].appId==targetId){
            if(removedOut!=NULL)*removedOut=appointments[i];
            for(int j=i;j<appCount-1;j++)appointments[j]=appointments[j+1];
            appCount--;
            return 1;
        }
    }
    return 0;
}

/* ---------- SHA-256 / HMAC-SHA256 / PBKDF2 (sifre dogrulama) ---------- */
typedef struct { uint32_t state[8]; uint64_t bitlen; uint8_t data[64]; size_t datalen; } SHA256_CTX;
static const uint32_t SHA256_K[64]={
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

static void sha256_transform(SHA256_CTX *ctx,const uint8_t data[]){
    uint32_t m[64],a,b,c,d,e,f,g,h,t1,t2;
    for(int i=0;i<16;i++){
        m[i]=((uint32_t)data[i*4]<<24)|((uint32_t)data[i*4+1]<<16)|((uint32_t)data[i*4+2]<<8)|((uint32_t)data[i*4+3]);
    }
    for(int i=16;i<64;i++){
        uint32_t s0=ROTR32(m[i-15],7)^ROTR32(m[i-15],18)^(m[i-15]>>3);
        uint32_t s1=ROTR32(m[i-2],17)^ROTR32(m[i-2],19)^(m[i-2]>>10);
        m[i]=m[i-16]+s0+m[i-7]+s1;
    }
    a=ctx->state[0];b=ctx->state[1];c=ctx->state[2];d=ctx->state[3];
    e=ctx->state[4];f=ctx->state[5];g=ctx->state[6];h=ctx->state[7];
    for(int i=0;i<64;i++){
        uint32_t S1=ROTR32(e,6)^ROTR32(e,11)^ROTR32(e,25);
        uint32_t ch=(e&f)^((~e)&g);
        t1=h+S1+ch+SHA256_K[i]+m[i];
        uint32_t S0=ROTR32(a,2)^ROTR32(a,13)^ROTR32(a,22);
        uint32_t maj=(a&b)^(a&c)^(b&c);
        t2=S0+maj;
        h=g;g=f;f=e;e=d+t1;d=c;c=b;b=a;a=t1+t2;
    }
    ctx->state[0]+=a;ctx->state[1]+=b;ctx->state[2]+=c;ctx->state[3]+=d;
    ctx->state[4]+=e;ctx->state[5]+=f;ctx->state[6]+=g;ctx->state[7]+=h;
}
static void sha256_init(SHA256_CTX *ctx){
    ctx->datalen=0;ctx->bitlen=0;
    ctx->state[0]=0x6a09e667;ctx->state[1]=0xbb67ae85;ctx->state[2]=0x3c6ef372;ctx->state[3]=0xa54ff53a;
    ctx->state[4]=0x510e527f;ctx->state[5]=0x9b05688c;ctx->state[6]=0x1f83d9ab;ctx->state[7]=0x5be0cd19;
}
static void sha256_update(SHA256_CTX *ctx,const uint8_t *data,size_t len){
    for(size_t i=0;i<len;i++){
        ctx->data[ctx->datalen++]=(uint8_t)data[i];
        if(ctx->datalen==64){
            sha256_transform(ctx,ctx->data);
            ctx->bitlen+=512;
            ctx->datalen=0;
        }
    }
}
static void sha256_final(SHA256_CTX *ctx,uint8_t hash[32]){
    size_t i=ctx->datalen;
    if(ctx->datalen<56){
        ctx->data[i++]=0x80;
        while(i<56)ctx->data[i++]=0;
    }else{
        ctx->data[i++]=0x80;
        while(i<64)ctx->data[i++]=0;
        sha256_transform(ctx,ctx->data);
        memset(ctx->data,0,56);
    }
    ctx->bitlen+=(uint64_t)ctx->datalen*8;
    for(int j=0;j<8;j++)ctx->data[63-j]=(uint8_t)((ctx->bitlen>>(8*j))&0xff);
    sha256_transform(ctx,ctx->data);
    for(int j=0;j<8;j++){
        hash[j*4+0]=(uint8_t)((ctx->state[j]>>24)&0xff);
        hash[j*4+1]=(uint8_t)((ctx->state[j]>>16)&0xff);
        hash[j*4+2]=(uint8_t)((ctx->state[j]>>8)&0xff);
        hash[j*4+3]=(uint8_t)(ctx->state[j]&0xff);
    }
}
static void hmac_setup(SHA256_CTX *inner,SHA256_CTX *outer,const uint8_t *key,size_t keylen){
    uint8_t k[64],pad[64];
    memset(k,0,64);
    if(keylen>64){ SHA256_CTX t; sha256_init(&t); sha256_update(&t,key,keylen); sha256_final(&t,k); }
    else memcpy(k,key,keylen);
    sha256_init(inner);
    for(int i=0;i<64;i++)pad[i]=(uint8_t)(k[i]^0x36);
    sha256_update(inner,pad,64);
    sha256_init(outer);
    for(int i=0;i<64;i++)pad[i]=(uint8_t)(k[i]^0x5c);
    sha256_update(outer,pad,64);
}
static void hmac_run(SHA256_CTX *baseIn,SHA256_CTX *baseOut,const uint8_t *msg,size_t len,uint8_t out[32]){
    SHA256_CTX ic=*baseIn,oc=*baseOut;
    uint8_t ih[32];
    sha256_update(&ic,msg,len);
    sha256_final(&ic,ih);
    sha256_update(&oc,ih,32);
    sha256_final(&oc,out);
}
static void pbkdf2_sha256(const uint8_t *pass,size_t passlen,const uint8_t *salt,size_t saltlen,int iter,uint8_t out[32]){
    SHA256_CTX baseIn,baseOut;
    hmac_setup(&baseIn,&baseOut,pass,passlen);
    uint8_t msg[80],u[32],t[32];
    memcpy(msg,salt,saltlen);
    msg[saltlen+0]=0;msg[saltlen+1]=0;msg[saltlen+2]=0;msg[saltlen+3]=1;
    hmac_run(&baseIn,&baseOut,msg,saltlen+4,u);
    memcpy(t,u,32);
    for(int i=1;i<iter;i++){
        hmac_run(&baseIn,&baseOut,u,32,u);
        for(int j=0;j<32;j++)t[j]^=u[j];
    }
    memcpy(out,t,32);
}
static int hexVal(char c){
    if(c>='0'&&c<='9')return c-'0';
    if(c>='a'&&c<='f')return c-'a'+10;
    if(c>='A'&&c<='F')return c-'A'+10;
    return -1;
}
static int hexToBytes(const char *hex,uint8_t *out,int maxLen){
    if(!hex)return 0;
    size_t L=strlen(hex);
    if(L==0||(L%2)!=0)return 0;
    int n=0;
    for(size_t i=0;i<L;i+=2){
        int h=hexVal(hex[i]),l=hexVal(hex[i+1]);
        if(h<0||l<0||n>=maxLen)return 0;
        out[n++]=(uint8_t)((h<<4)|l);
    }
    return n;
}
static void bytesToHex(const uint8_t *in,int len,char *out){
    const char *H="0123456789abcdef";
    for(int i=0;i<len;i++){ out[i*2]=H[in[i]>>4]; out[i*2+1]=H[in[i]&15]; }
    out[len*2]='\0';
}
static int strEqCI(const char *a,const char *b){
    if(!a||!b)return 0;
    while(*a&&*b){
        if(tolower((unsigned char)*a)!=tolower((unsigned char)*b))return 0;
        a++;b++;
    }
    return *a=='\0'&&*b=='\0';
}
static int verifySecret(const char *pass,const char *saltHex,const char *hashHex){
    uint8_t salt[32];
    int slen=hexToBytes(saltHex,salt,32);
    if(slen<=0)return 0;
    uint8_t out[32];
    pbkdf2_sha256((const uint8_t*)(pass?pass:""),strlen(pass?pass:""),salt,slen,PBKDF2_ITER,out);
    char hex[65];
    bytesToHex(out,32,hex);
    return strcmp(hex,hashHex?hashHex:"")==0;
}
static char hashOut[65];

EMSCRIPTEN_KEEPALIVE
const char* wasm_hash_password(const char* pass,const char* saltHex){
    uint8_t salt[32];
    int slen=hexToBytes(saltHex,salt,32);
    if(slen<=0){ strcpy(hashOut,""); return hashOut; }
    uint8_t out[32];
    pbkdf2_sha256((const uint8_t*)(pass?pass:""),strlen(pass?pass:""),salt,slen,PBKDF2_ITER,out);
    bytesToHex(out,32,hashOut);
    return hashOut;
}

/* ---------- Online randevular (E-Hekim) ---------- */
static int hhmmToInt(const char *t){
    int v=0;
    if(!t)return 0;
    for(int i=0;t[i];i++){ if(t[i]>='0'&&t[i]<='9')v=v*10+(t[i]-'0'); }
    return v;
}
static void isoToTr(const char *iso,char *out){
    if(!iso||strlen(iso)<10){ strcpy(out,""); return; }
    sprintf(out,"%c%c/%c%c/%c%c%c%c",iso[8],iso[9],iso[5],iso[6],iso[0],iso[1],iso[2],iso[3]);
}
static int slotBookedInternal(const char *doctor,const char *dateISO,const char *time){
    if(!doctor||!dateISO||!time)return 0;
    char tr[16];
    isoToTr(dateISO,tr);
    int ts=hhmmToInt(time);
    for(int i=0;i<appCount;i++){
        if(strcmp(appointments[i].doctor,doctor)==0&&strcmp(appointments[i].date,tr)==0&&appointments[i].timeSlot==ts)return 1;
    }
    for(int i=0;i<onlineCount;i++){
        if(strcmp(onlineApps[i].doctor,doctor)==0&&strcmp(onlineApps[i].dateISO,dateISO)==0&&strcmp(onlineApps[i].time,time)==0)return 1;
    }
    return 0;
}
EMSCRIPTEN_KEEPALIVE
int wasm_is_slot_booked(const char *doctor,const char *dateISO,const char *time){
    return slotBookedInternal(doctor,dateISO,time);
}
EMSCRIPTEN_KEEPALIVE
int wasm_add_online_appointment(int appId,const char* clinic,const char* doctor,const char* dateISO,const char* day,const char* time,const char* patientName,const char* tc){
    if(onlineCount>=MAX_RECORDS)return -2;
    if(slotBookedInternal(doctor,dateISO,time))return -3;
    OnlineApp *a=&onlineApps[onlineCount++];
    a->appId=appId;
    strncpy(a->clinic,clinic?clinic:"",59);a->clinic[59]='\0';
    strncpy(a->doctor,doctor?doctor:"",59);a->doctor[59]='\0';
    strncpy(a->dateISO,dateISO?dateISO:"",11);a->dateISO[11]='\0';
    strncpy(a->day,day?day:"",39);a->day[39]='\0';
    strncpy(a->time,time?time:"",7);a->time[7]='\0';
    strncpy(a->patientName,patientName?patientName:"",49);a->patientName[49]='\0';
    strncpy(a->tc,tc?tc:"",15);a->tc[15]='\0';
    return 1;
}
EMSCRIPTEN_KEEPALIVE
int wasm_delete_online_appointment(int appId){
    for(int i=0;i<onlineCount;i++){
        if(onlineApps[i].appId==appId){
            for(int j=i;j<onlineCount-1;j++)onlineApps[j]=onlineApps[j+1];
            onlineCount--;
            return 1;
        }
    }
    return 0;
}
EMSCRIPTEN_KEEPALIVE
const char* wasm_get_online_appointments(){
    strcpy(jsonBuffer,"[");
    for(int i=0;i<onlineCount;i++){
        if(i>0)strcat(jsonBuffer,",");
        char item[380];
        sprintf(item,"{\"appId\":%d,\"clinic\":\"%s\",\"doctor\":\"%s\",\"dateISO\":\"%s\",\"day\":\"%s\",\"time\":\"%s\",\"patientName\":\"%s\",\"tc\":\"%s\"}",
                onlineApps[i].appId,onlineApps[i].clinic,onlineApps[i].doctor,onlineApps[i].dateISO,onlineApps[i].day,onlineApps[i].time,onlineApps[i].patientName,onlineApps[i].tc);
        strcat(jsonBuffer,item);
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

/* ---------- Doktor yonetimi ---------- */
EMSCRIPTEN_KEEPALIVE
int wasm_set_doctor_auth(int docId,const char* email,const char* saltHex,const char* hashHex){
    if(!email||!email[0]||!saltHex||!saltHex[0]||!hashHex||!hashHex[0])return 0;
    for(int i=0;i<docAuthCount;i++){
        if(docAuths[i].docId==docId){
            strncpy(docAuths[i].email,email,79);docAuths[i].email[79]='\0';
            strncpy(docAuths[i].salt,saltHex,32);docAuths[i].salt[32]='\0';
            strncpy(docAuths[i].hash,hashHex,64);docAuths[i].hash[64]='\0';
            return 1;
        }
    }
    if(docAuthCount>=MAX_DOC_AUTH)return 0;
    DocAuth *d=&docAuths[docAuthCount++];
    d->docId=docId;
    strncpy(d->email,email,79);d->email[79]='\0';
    strncpy(d->salt,saltHex,32);d->salt[32]='\0';
    strncpy(d->hash,hashHex,64);d->hash[64]='\0';
    return 1;
}
EMSCRIPTEN_KEEPALIVE
int wasm_add_doctor(int docId,const char* name,int clinicIndex,int seniority,const char* email,const char* saltHex,const char* hashHex){
    for(int i=0;i<doctorCount;i++){ if(doctors[i].docId==docId)return 0; }
    if(doctorCount>=MAX_DOCTORS)return -2;
    if(clinicIndex<0||clinicIndex>=MAX_CLINICS)clinicIndex=0;
    Doctor *d=&doctors[doctorCount++];
    d->docId=docId;
    d->clinicIndex=clinicIndex;
    strncpy(d->name,name?name:"",59);d->name[59]='\0';
    d->seniority=seniority;
    if(email&&email[0])wasm_set_doctor_auth(docId,email,saltHex?saltHex:"",hashHex?hashHex:"");
    return 1;
}
EMSCRIPTEN_KEEPALIVE
int wasm_remove_doctor(int docId){
    int idx=-1;
    for(int i=0;i<doctorCount;i++){ if(doctors[i].docId==docId){ idx=i; break; } }
    if(idx<0)return 0;
    for(int j=idx;j<doctorCount-1;j++)doctors[j]=doctors[j+1];
    doctorCount--;
    for(int i=0;i<docAuthCount;i++){
        if(docAuths[i].docId==docId){
            for(int j=i;j<docAuthCount-1;j++)docAuths[j]=docAuths[j+1];
            docAuthCount--;
            break;
        }
    }
    return 1;
}
EMSCRIPTEN_KEEPALIVE
const char* wasm_login_doctor(const char* email,const char* pass){
    strcpy(jsonBuffer,"{}");
    if(!email||!email[0])return jsonBuffer;
    for(int i=0;i<docAuthCount;i++){
        if(strEqCI(docAuths[i].email,email)){
            if(!verifySecret(pass,docAuths[i].salt,docAuths[i].hash))return jsonBuffer;
            int id=docAuths[i].docId;
            Doctor *doc=NULL;
            for(int k=0;k<doctorCount;k++){ if(doctors[k].docId==id){ doc=&doctors[k]; break; } }
            if(!doc)return jsonBuffer;
            sprintf(jsonBuffer,"{\"role\":\"doctor\",\"docId\":%d,\"name\":\"%s\",\"email\":\"%s\",\"clinicIndex\":%d,\"clinic\":\"%s\",\"seniority\":%d}",
                    doc->docId,doc->name,docAuths[i].email,doc->clinicIndex,clinics[doc->clinicIndex],doc->seniority);
            return jsonBuffer;
        }
    }
    return jsonBuffer;
}

/* ---------- Yonetici ve hasta hesaplari ---------- */
EMSCRIPTEN_KEEPALIVE
int wasm_set_admin(const char* email,const char* saltHex,const char* hashHex){
    if(!email||!email[0]||!saltHex||!saltHex[0]||!hashHex||!hashHex[0])return 0;
    adminAcc.exists=1;
    strncpy(adminAcc.email,email,79);adminAcc.email[79]='\0';
    strncpy(adminAcc.salt,saltHex,32);adminAcc.salt[32]='\0';
    strncpy(adminAcc.hash,hashHex,64);adminAcc.hash[64]='\0';
    return 1;
}
EMSCRIPTEN_KEEPALIVE
const char* wasm_login_admin(const char* email,const char* pass){
    strcpy(jsonBuffer,"{}");
    if(!adminAcc.exists||!strEqCI(adminAcc.email,email))return jsonBuffer;
    if(!verifySecret(pass,adminAcc.salt,adminAcc.hash))return jsonBuffer;
    sprintf(jsonBuffer,"{\"role\":\"admin\",\"email\":\"%s\"}",adminAcc.email);
    return jsonBuffer;
}
EMSCRIPTEN_KEEPALIVE
int wasm_load_user(const char* name,const char* email,const char* saltHex,const char* hashHex){
    if(!email||!email[0]||!saltHex||!saltHex[0]||!hashHex||!hashHex[0])return 0;
    for(int i=0;i<accountCount;i++){ if(strEqCI(accounts[i].email,email))return 0; }
    if(accountCount>=MAX_RECORDS)return 0;
    UserAccount *u=&accounts[accountCount++];
    strncpy(u->name,name?name:"",49);u->name[49]='\0';
    strncpy(u->email,email,79);u->email[79]='\0';
    strncpy(u->salt,saltHex,32);u->salt[32]='\0';
    strncpy(u->hash,hashHex,64);u->hash[64]='\0';
    return 1;
}
EMSCRIPTEN_KEEPALIVE
int wasm_add_user(const char* name,const char* email,const char* pass,const char* saltHex){
    if(!email||!email[0]||!saltHex)return -1;
    for(int i=0;i<accountCount;i++){ if(strEqCI(accounts[i].email,email))return 0; }
    if(accountCount>=MAX_RECORDS)return -2;
    uint8_t salt[32];
    int slen=hexToBytes(saltHex,salt,32);
    if(slen<=0)return -1;
    uint8_t out[32];
    pbkdf2_sha256((const uint8_t*)(pass?pass:""),strlen(pass?pass:""),salt,slen,PBKDF2_ITER,out);
    char hex[65];
    bytesToHex(out,32,hex);
    UserAccount *u=&accounts[accountCount++];
    strncpy(u->name,name?name:"",49);u->name[49]='\0';
    strncpy(u->email,email,79);u->email[79]='\0';
    strncpy(u->salt,saltHex,32);u->salt[32]='\0';
    strncpy(u->hash,hex,64);u->hash[64]='\0';
    return 1;
}
EMSCRIPTEN_KEEPALIVE
const char* wasm_login_user(const char* email,const char* pass){
    strcpy(jsonBuffer,"{}");
    if(!email||!email[0])return jsonBuffer;
    for(int i=0;i<accountCount;i++){
        if(strEqCI(accounts[i].email,email)){
            if(!verifySecret(pass,accounts[i].salt,accounts[i].hash))return jsonBuffer;
            sprintf(jsonBuffer,"{\"role\":\"user\",\"name\":\"%s\",\"email\":\"%s\"}",accounts[i].name,accounts[i].email);
            return jsonBuffer;
        }
    }
    return jsonBuffer;
}
EMSCRIPTEN_KEEPALIVE
const char* wasm_get_users_full(){
    strcpy(jsonBuffer,"[");
    for(int i=0;i<accountCount;i++){
        if(i>0)strcat(jsonBuffer,",");
        char item[320];
        sprintf(item,"{\"name\":\"%s\",\"email\":\"%s\",\"salt\":\"%s\",\"hash\":\"%s\"}",accounts[i].name,accounts[i].email,accounts[i].salt,accounts[i].hash);
        strcat(jsonBuffer,item);
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}


EMSCRIPTEN_KEEPALIVE
void wasm_init(){
    initStack(&undoStack);
    initStack(&redoStack);
    initQueue(&waitingQueue);
    if(trieRoot!=NULL)freeTrie(trieRoot);
    trieRoot=createTrieNode();
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinics(){
    strcpy(jsonBuffer,"[");
    for(int i=0;i<MAX_CLINICS;i++){
        if(i>0)strcat(jsonBuffer,",");
        strcat(jsonBuffer,"\"");
        strcat(jsonBuffer,clinics[i]);
        strcat(jsonBuffer,"\"");
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_all(){
    strcpy(jsonBuffer,"[");
    for(int i=0;i<doctorCount;i++){
        if(i>0)strcat(jsonBuffer,",");
        char email[80];
        const char *em=NULL;
        for(int k=0;k<docAuthCount;k++){ if(docAuths[k].docId==doctors[i].docId&&docAuths[k].email[0]){ em=docAuths[k].email; break; } }
        if(!em){ sprintf(email,"dr%d@medeniyet.edu.tr",doctors[i].docId); em=email; }
        char item[340];
        sprintf(item,"{\"id\":%d,\"clinicIndex\":%d,\"clinic\":\"%s\",\"name\":\"%s\",\"seniority\":%d,\"email\":\"%s\"}",
                doctors[i].docId,doctors[i].clinicIndex,clinics[doctors[i].clinicIndex],doctors[i].name,doctors[i].seniority,em);
        strcat(jsonBuffer,item);
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_doctors_by_clinic(int clinicIdx){
    Doctor deptDocs[MAX_DOCTORS];
    int count=0;
    for(int i=0;i<doctorCount;i++){
        if(doctors[i].clinicIndex==clinicIdx)deptDocs[count++]=doctors[i];
    }
    if(count>1)quickSortDoctors(deptDocs,0,count-1);
    strcpy(jsonBuffer,"[");
    for(int i=0;i<count;i++){
        if(i>0)strcat(jsonBuffer,",");
        char item[256];
        sprintf(item,"{\"id\":%d,\"name\":\"%s\",\"seniority\":%d}",deptDocs[i].docId,deptDocs[i].name,deptDocs[i].seniority);
        strcat(jsonBuffer,item);
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_patient(int id,const char *name,int age){
    if(searchAVL(patientRoot,id)!=NULL)return 0;
    patientRoot=insertAVL(patientRoot,id,name,age);
    if(trieRoot==NULL)trieRoot=createTrieNode();
    trieInsert(trieRoot,name,id);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_patient(int id){
    if(searchAVL(patientRoot,id)==NULL)return 0;
    patientRoot=deleteAVL(patientRoot,id);
    if(trieRoot!=NULL)freeTrie(trieRoot);
    trieRoot=createTrieNode();
    rebuildTrieFromAVL(patientRoot);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_patients(){
    strcpy(jsonBuffer,"[");
    int first=1;
    inorderToJson(patientRoot,&first);
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_trie_search_patients(const char *prefix){
    strcpy(jsonBuffer,"[");
    if(trieRoot!=NULL&&prefix!=NULL){
        TrieNode *cur=trieRoot;
        int ok=1;
        for(int i=0;prefix[i]!='\0';i++){
            int idx=charToIdx(prefix[i]);
            if(idx<0)continue;
            if(cur->children[idx]==NULL){ok=0;break;}
            cur=cur->children[idx];
        }
        if(ok){
            int first=1;
            collectTriePatients(cur,&first);
        }
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_add_appointment(int appId,int patientId,const char *clinic,const char *doctor,const char *date,int timeSlot){
    if(appCount>=MAX_RECORDS)return -2;
    if(searchAVL(patientRoot,patientId)==NULL)return -1;
    for(int i=0;i<appCount;i++){
        if(strcmp(appointments[i].clinic,clinic)==0&&
           strcmp(appointments[i].doctor,doctor)==0&&
           strcmp(appointments[i].date,date)==0&&
           appointments[i].timeSlot==timeSlot){
            return -3;
        }
    }
    Appointment a;
    a.appId=appId;
    a.patientId=patientId;
    strncpy(a.clinic,clinic,59);a.clinic[59]='\0';
    strncpy(a.doctor,doctor,59);a.doctor[59]='\0';
    strncpy(a.date,date,14);a.date[14]='\0';
    a.timeSlot=timeSlot;
    appointments[appCount++]=a;
    Action act={"ADD",a};
    push(&undoStack,act);
    initStack(&redoStack);
    return 1;
}

EMSCRIPTEN_KEEPALIVE
int wasm_delete_appointment(int appId){
    Appointment removed;
    if(removeAppointmentById(appId,&removed)){
        Action act={"DELETE",removed};
        push(&undoStack,act);
        initStack(&redoStack);
        return 1;
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
EMSCRIPTEN_KEEPALIVE
EMSCRIPTEN_KEEPALIVE
int wasm_clear_history(){ initStack(&undoStack); initStack(&redoStack); return 1; }
int wasm_can_undo(){ return undoStack.top>=0?1:0; }
EMSCRIPTEN_KEEPALIVE
int wasm_can_redo(){ return redoStack.top>=0?1:0; }

EMSCRIPTEN_KEEPALIVE
int wasm_undo(){
    if(undoStack.top<0)return 0;
    Action last=pop(&undoStack);
    if(strcmp(last.type,"ADD")==0){
        if(removeAppointmentById(last.app.appId,NULL)){
            push(&redoStack,last);
            return 1;
        }
    }else if(strcmp(last.type,"DELETE")==0){
        if(appCount<MAX_RECORDS){
            appointments[appCount++]=last.app;
            push(&redoStack,last);
            return 2;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_redo(){
    if(redoStack.top<0)return 0;
    Action act=pop(&redoStack);
    if(strcmp(act.type,"ADD")==0){
        if(appCount<MAX_RECORDS){
            appointments[appCount++]=act.app;
            push(&undoStack,act);
            return 1;
        }
    }else if(strcmp(act.type,"DELETE")==0){
        if(removeAppointmentById(act.app.appId,NULL)){
            push(&undoStack,act);
            return 2;
        }
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_appointments_sorted(){
    if(appCount>1)mergeSortAppointments(appointments,0,appCount-1);
    strcpy(jsonBuffer,"[");
    for(int i=0;i<appCount;i++){
        if(i>0)strcat(jsonBuffer,",");
        Patient *p=searchAVL(patientRoot,appointments[i].patientId);
        const char *pName=p?p->name:"Bilinmeyen";
        char item[512];
        sprintf(item,"{\"appId\":%d,\"patientId\":%d,\"patientName\":\"%s\",\"clinic\":\"%s\",\"doctor\":\"%s\",\"date\":\"%s\",\"timeSlot\":%d}",
                appointments[i].appId,appointments[i].patientId,pName,
                appointments[i].clinic,appointments[i].doctor,
                appointments[i].date,appointments[i].timeSlot);
        strcat(jsonBuffer,item);
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
int wasm_check_slot_binary_search(const char *clinic,const char *date,int timeSlot){
    if(appCount==0)return 0;
    Appointment temp[MAX_RECORDS];
    for(int i=0;i<appCount;i++)temp[i]=appointments[i];
    mergeSortBySlot(temp,0,appCount-1);
    return (binarySearchSlot(temp,0,appCount-1,clinic,date,timeSlot)!=-1)?1:0;
}

EMSCRIPTEN_KEEPALIVE
int wasm_enqueue_waiting(int patientId,const char *name,const char *clinic,int priority){
    QueueItem item;
    item.patientId=patientId;
    strncpy(item.name,name,49);item.name[49]='\0';
    strncpy(item.clinic,clinic,59);item.clinic[59]='\0';
    item.priority=priority;
    return enqueue(&waitingQueue,item);
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_dequeue_waiting(){
    QueueItem out;
    if(!dequeue(&waitingQueue,&out))return "{}";
    sprintf(jsonBuffer,"{\"patientId\":%d,\"name\":\"%s\",\"clinic\":\"%s\",\"priority\":%d}",out.patientId,out.name,out.clinic,out.priority);
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_waiting_queue(){
    strcpy(jsonBuffer,"[");
    for(int i=0;i<waitingQueue.count;i++){
        int idx=(waitingQueue.front+i)%MAX_RECORDS;
        if(i>0)strcat(jsonBuffer,",");
        char item[256];
        sprintf(item,"{\"patientId\":%d,\"name\":\"%s\",\"clinic\":\"%s\",\"priority\":%d}",
                waitingQueue.items[idx].patientId,waitingQueue.items[idx].name,
                waitingQueue.items[idx].clinic,waitingQueue.items[idx].priority);
        strcat(jsonBuffer,item);
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_nodes(){
    strcpy(jsonBuffer,"[");
    for(int i=0;i<MAX_NODES;i++){
        if(i>0)strcat(jsonBuffer,",");
        strcat(jsonBuffer,"\"");
        strcat(jsonBuffer,nodeNames[i]);
        strcat(jsonBuffer,"\"");
    }
    strcat(jsonBuffer,"]");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_shortest_path_dijkstra(int src,int dst){
    if(src<0||src>=MAX_NODES||dst<0||dst>=MAX_NODES)return "{}";
    int dist[MAX_NODES],visited[MAX_NODES],parent[MAX_NODES];
    for(int i=0;i<MAX_NODES;i++){dist[i]=INF;visited[i]=0;parent[i]=-1;}
    dist[src]=0;
    for(int c=0;c<MAX_NODES-1;c++){
        int u=-1,minD=INF;
        for(int i=0;i<MAX_NODES;i++){
            if(!visited[i]&&dist[i]<minD){minD=dist[i];u=i;}
        }
        if(u==-1)break;
        visited[u]=1;
        for(int v=0;v<MAX_NODES;v++){
            if(!visited[v]&&graph[u][v]>0&&dist[u]+graph[u][v]<dist[v]){
                dist[v]=dist[u]+graph[u][v];
                parent[v]=u;
            }
        }
    }
    int path[MAX_NODES],len=0;
    for(int cur=dst;cur!=-1;cur=parent[cur])path[len++]=cur;
    strcpy(jsonBuffer,"{\"distance\":");
    char tmp[64];
    sprintf(tmp,"%d,\"path\":[",dist[dst]>=INF?-1:dist[dst]);
    strcat(jsonBuffer,tmp);
    for(int i=len-1;i>=0;i--){
        if(i<len-1)strcat(jsonBuffer,",");
        strcat(jsonBuffer,"\"");
        strcat(jsonBuffer,nodeNames[path[i]]);
        strcat(jsonBuffer,"\"");
    }
    strcat(jsonBuffer,"]}");
    return jsonBuffer;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_export_csv(){
    strcpy(jsonBuffer,"appId,patientId,clinic,doctor,date,timeSlot\n");
    for(int i=0;i<appCount;i++){
        char line[256];
        sprintf(line,"%d,%d,%s,%s,%s,%d\n",
                appointments[i].appId,appointments[i].patientId,
                appointments[i].clinic,appointments[i].doctor,
                appointments[i].date,appointments[i].timeSlot);
        strcat(jsonBuffer,line);
    }
    return jsonBuffer;
}

/* ===================== Oturum, TC esleme, saatler, tarihler, graf verisi, rehber ===================== */

static void jsonCopy(char *dst,size_t cap,const char *src){
    size_t o=0; if(!src)src="";
    for(size_t i=0;src[i]&&o+6<cap;i++){
        unsigned char c=(unsigned char)src[i];
        if(c=='"'||c=='\\'){dst[o++]='\\';dst[o++]=(char)c;}
        else if(c=='\n'){dst[o++]='\\';dst[o++]='n';}
        else if(c<0x20){dst[o++]=' ';}
        else dst[o++]=(char)c;
    }
    dst[o]='\0';
}

/* --- Oturum (session): baslat, sorgula, temizle --- */
static int sesActive=0;
static double sesExp=0;
static char sesRole[16]="",sesEmail[80]="",sesName[80]="",sesDoc[80]="";
static char sesBuf[640];

EMSCRIPTEN_KEEPALIVE
int wasm_session_set(const char *role,const char *email,const char *name,const char *doctor,double ttlSec){
    if(ttlSec<=0){sesActive=0;return 0;}
    sesActive=1;
    sesExp=(double)time(NULL)+ttlSec;
    strncpy(sesRole,role?role:"",15);sesRole[15]='\0';
    strncpy(sesEmail,email?email:"",79);sesEmail[79]='\0';
    strncpy(sesName,name?name:"",79);sesName[79]='\0';
    strncpy(sesDoc,doctor?doctor:"",79);sesDoc[79]='\0';
    return 1;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_session_get(){
    if(!sesActive)return "null";
    double now=(double)time(NULL);
    if(now>=sesExp){sesActive=0;return "null";}
    char r[140],e[200],n[200],d[200];
    jsonCopy(r,sizeof r,sesRole);jsonCopy(e,sizeof e,sesEmail);jsonCopy(n,sizeof n,sesName);jsonCopy(d,sizeof d,sesDoc);
    snprintf(sesBuf,sizeof sesBuf,"{\"role\":\"%s\",\"email\":\"%s\",\"name\":\"%s\",\"doctorName\":\"%s\",\"remaining\":%d}",r,e,n,d,(int)(sesExp-now));
    return sesBuf;
}

EMSCRIPTEN_KEEPALIVE
int wasm_session_clear(){
    sesActive=0;sesExp=0;sesRole[0]=sesEmail[0]=sesName[0]=sesDoc[0]='\0';
    return 1;
}

/* --- TC <-> hasta kimligi eslemesi --- */
#define MAX_TCMAP 400
typedef struct { char tc[12]; int id; } TcEntry;
static TcEntry tcEntries[MAX_TCMAP];
static int tcCount=0;

EMSCRIPTEN_KEEPALIVE
int wasm_tc_register(const char *tc,int id){
    if(!tc||!*tc||id<=0)return id;
    for(int i=0;i<tcCount;i++) if(strcmp(tcEntries[i].tc,tc)==0){tcEntries[i].id=id;return id;}
    if(tcCount>=MAX_TCMAP)return id;
    strncpy(tcEntries[tcCount].tc,tc,11);tcEntries[tcCount].tc[11]='\0';
    tcEntries[tcCount].id=id;tcCount++;
    return id;
}

EMSCRIPTEN_KEEPALIVE
int wasm_tc_to_id(const char *tc){
    if(!tc)tc="";
    for(int i=0;i<tcCount;i++) if(strcmp(tcEntries[i].tc,tc)==0) return tcEntries[i].id;
    uint32_t h=2166136261u;
    for(int i=0;tc[i];i++){ h^=(unsigned char)tc[i]; h*=16777619u; }
    int id=(int)(h%2000000000u)+1000;
    if(tcCount<MAX_TCMAP){
        strncpy(tcEntries[tcCount].tc,tc,11);tcEntries[tcCount].tc[11]='\0';
        tcEntries[tcCount].id=id;tcCount++;
    }
    return id;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_id_to_tc(int id){
    for(int i=0;i<tcCount;i++) if(tcEntries[i].id==id) return tcEntries[i].tc;
    return "";
}

/* --- Randevu saatleri --- */
static const int SLOT_VALS[23]={830,850,900,920,940,1000,1020,1040,1100,1120,1140,1300,1320,1340,1400,1420,1440,1500,1520,1540,1600,1620,1640};
static char slotBuf[256];
static char fmtBuf[8];

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_slots(){
    strcpy(slotBuf,"[");
    for(int i=0;i<23;i++){
        char tmp[12];
        snprintf(tmp,sizeof tmp,"%s%d",i?",":"",SLOT_VALS[i]);
        strcat(slotBuf,tmp);
    }
    strcat(slotBuf,"]");
    return slotBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_format_slot(int v){
    snprintf(fmtBuf,sizeof fmtBuf,"%02d:%02d",v/100,v%100);
    return fmtBuf;
}

/* --- Tarihler: bugunden itibaren 15 gun (Turkiye saati UTC+3) --- */
static void civilFromDays(long long z,int *y,int *m,int *d){
    z+=719468;
    long long era=(z>=0?z:z-146096)/146097;
    unsigned doe=(unsigned)(z-era*146097);
    unsigned yoe=(doe-doe/1460+doe/36524-doe/146096)/365;
    long long yy=(long long)yoe+era*400;
    unsigned doy=doe-(365*yoe+yoe/4-yoe/100);
    unsigned mp=(5*doy+2)/153;
    unsigned dd=doy-(153*mp+2)/5+1;
    unsigned mm=mp+(mp<10?3:(unsigned)-9);
    *y=(int)(yy+(mm<=2));
    *m=(int)mm; *d=(int)dd;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_dates(int mode){
    static char dateBuf[2048];
    const char *full[7]={"Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"};
    const char *shrt[7]={"Paz","Pzt","Sal","Car","Per","Cum","Cmt"};
    const char **dayNames=(mode==0)?full:shrt;
    long long t=(long long)time(NULL)+3*3600;
    long long days=t/86400;
    strcpy(dateBuf,"[");
    for(int i=0;i<15;i++){
        long long z=days+i; int y,m,d;
        civilFromDays(z,&y,&m,&d);
        int dow=(int)(((z+4)%7+7)%7);
        char item[160];
        snprintf(item,sizeof item,"%s{\"iso\":\"%04d-%02d-%02d\",\"tr\":\"%02d/%02d/%04d\",\"day\":\"%s\"}",i?",":"",y,m,d,d,m,y,dayNames[dow]);
        strcat(dateBuf,item);
    }
    strcat(dateBuf,"]");
    return dateBuf;
}

/* --- Rota grafigi dugum ve kenar verisi --- */
typedef struct {int id;const char*name;const char*block;const char*floor;const char*note;int x,y;} LocDef;
static const LocDef LOC_DEFS[7]={
    {0,"Ana Giriş","A Blok","Zemin","Danışma",90,265},
    {1,"Acil Servis","A Blok","Zemin","7/24 acil",90,100},
    {2,"Dahiliye","A Blok","1. Kat","A-1",230,175},
    {3,"MR / BT","B Blok","Bodrum","Radyoloji",340,275},
    {4,"Çocuk","B Blok","1. Kat","B-1",360,110},
    {5,"Ortopedi","B Blok","2. Kat","Asansör B",480,220},
    {6,"Cerrahi","C Blok","2. Kat","C-2",560,95}
};
static const int EDGE_DEFS[11][3]={{0,1,65},{0,2,45},{0,3,95},{1,2,55},{1,4,110},{2,3,70},{2,4,60},{3,5,85},{4,5,50},{4,6,90},{5,6,55}};

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_locations(){
    static char locBuf[1600];
    strcpy(locBuf,"[");
    for(int i=0;i<7;i++){
        char item[256];
        snprintf(item,sizeof item,"%s{\"id\":%d,\"name\":\"%s\",\"block\":\"%s\",\"floor\":\"%s\",\"note\":\"%s\",\"x\":%d,\"y\":%d}",i?",":"",LOC_DEFS[i].id,LOC_DEFS[i].name,LOC_DEFS[i].block,LOC_DEFS[i].floor,LOC_DEFS[i].note,LOC_DEFS[i].x,LOC_DEFS[i].y);
        strcat(locBuf,item);
    }
    strcat(locBuf,"]");
    return locBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_edges(){
    static char edgeBuf[512];
    strcpy(edgeBuf,"[");
    for(int i=0;i<11;i++){
        char item[32];
        snprintf(item,sizeof item,"%s[%d,%d,%d]",i?",":"",EDGE_DEFS[i][0],EDGE_DEFS[i][1],EDGE_DEFS[i][2]);
        strcat(edgeBuf,item);
    }
    strcat(edgeBuf,"]");
    return edgeBuf;
}

/* --- Klinik rehberi (SSS) ve aciklama metni --- */
static char faqBuf[16384];
static char descBuf[400];

static int japp(char *dst,int cap,int off,const char *s){
    int n=(int)strlen(s);
    if(off+n>=cap)n=cap-1-off;
    if(n>0){memcpy(dst+off,s,(size_t)n);off+=n;}
    dst[off]='\0';
    return off;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinic_desc(int idx){
    if(idx<0||idx>=MAX_CLINICS)idx=0;
    snprintf(descBuf,sizeof descBuf,"%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.",clinics[idx]);
    return descBuf;
}

EMSCRIPTEN_KEEPALIVE
const char* wasm_get_clinic_faq(int idx){
    if(idx<0||idx>=MAX_CLINICS)idx=0;
    const char *name=clinics[idx];
    char desc[400];
    snprintf(desc,sizeof desc,"%s birimi, uzman hekim kadrosuyla tanı, tedavi ve izlem hizmeti sunar.",name);
    const char *scope="Klinik muayene, tetkik koordinasyonu ve düzenli kontrol süreçleri yürütülür.";
    char q[7][200],b[7][900];
    snprintf(q[0],200,"%s Nedir?",name);
    snprintf(q[1],200,"%s Neye Bakar?",name);
    snprintf(q[2],200,"%s Hastalıkları Nelerdir?",name);
    snprintf(q[3],200,"%s Belirtileri Nelerdir?",name);
    snprintf(q[4],200,"%s Tanı ve Testler Nelerdir?",name);
    snprintf(q[5],200,"%s Tedavi Yöntemleri",name);
    snprintf(q[6],200,"%s Sonrası Takip",name);
    snprintf(b[0],900,"%s, %s Medeniyet Sağlık kampüsünde güncel tıbbi kılavuzlara ve multidisipliner hasta güvenliği standartlarına uygun olarak yapılandırılmıştır.",name,desc);
    snprintf(b[1],900,"Birimimiz %s İlk muayenede ayrıntılı anamnez alınır, gerekli görülürse ilgili branşlarla konsültasyon planlanır.",scope);
    snprintf(b[2],900,"%s kapsamında doğumsal, edinsel, enflamatuvar, metabolik ve dejeneratif tablolar ele alınır.",name);
    snprintf(b[3],900,"Uzayan ağrı, fonksiyon kısıtlılığı, tekrarlayan şikayetler veya laboratuvar sapmaları %s değerlendirmesi gerektirir.",name);
    strcpy(b[4],"Tanı süreci fizik muayene bulgularının laboratuvar, görüntüleme ve klinik testlerle desteklenmesiyle ilerler.");
    strcpy(b[5],"Tedavi planı medikal yaklaşımlar, yaşam tarzı düzenlemeleri veya cerrahi seçeneklerle oluşturulur.");
    strcpy(b[6],"Tedavi veya işlem sonrasında düzenli kontrol randevuları ile iyileşme yanıtı ve olası nüks riskleri izlenir.");
    int off=0,cap=(int)sizeof faqBuf;
    off=japp(faqBuf,cap,off,"[");
    for(int i=0;i<7;i++){
        char hdr[48],eq[700],eb[1100];
        snprintf(hdr,sizeof hdr,"%s{\"id\":\"faq-%d\",\"num\":\"0%d\",\"q\":\"",i?",":"",i+1,i+1);
        jsonCopy(eq,sizeof eq,q[i]);jsonCopy(eb,sizeof eb,b[i]);
        off=japp(faqBuf,cap,off,hdr);
        off=japp(faqBuf,cap,off,eq);
        off=japp(faqBuf,cap,off,"\",\"p\":[\"");
        off=japp(faqBuf,cap,off,eb);
        off=japp(faqBuf,cap,off,"\"]}");
    }
    off=japp(faqBuf,cap,off,"]");
    return faqBuf;
}

/* --- Anasayfada one cikan birimler --- */
EMSCRIPTEN_KEEPALIVE
const char* wasm_get_featured_clinics(){
    static const int idxs[8]={0,6,13,15,17,18,4,11};
    static const char *imgs[8]={"img/images.jpeg","img/images (1).jpeg","img/images (2).jpeg","img/images.webp","img/images (3).jpeg","img/images (4).jpeg","img/cocuk-cerrahisi-5db5605d137bf.jpg","img/images (5).jpeg"};
    static char featBuf[1200];
    strcpy(featBuf,"[");
    for(int i=0;i<8;i++){
        char item[256];
        snprintf(item,sizeof item,"%s{\"idx\":%d,\"img\":\"%s\"}",i?",":"",idxs[i],imgs[i]);
        strcat(featBuf,item);
    }
    strcat(featBuf,"]");
    return featBuf;
}

/* --- Rastgele tuz (salt) --- */
static int randSeeded=0;
static char saltBuf[33];

EMSCRIPTEN_KEEPALIVE
const char* wasm_random_salt(){
    if(!randSeeded){ srand((unsigned)((uint32_t)time(NULL)^((uint32_t)clock()*2654435761u))); randSeeded=1; }
    for(int i=0;i<32;i++){
        int r=rand()&15;
        saltBuf[i]=(char)(r<10?'0'+r:'a'+r-10);
    }
    saltBuf[32]='\0';
    return saltBuf;
}
