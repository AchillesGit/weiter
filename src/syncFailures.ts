// Count completed failed attempts, not enqueues or requests still in flight.
export class SyncFailures {
 private count=0;
 reset(){this.count=0;}
 failed(){return ++this.count>=3;}
}
