 
(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PROJECT-ID u101)
(define-constant ERR-INVALID-AMOUNT u102)
(define-constant ERR-ESCROW-NOT-ACTIVE u103)
(define-constant ERR-INSUFFICIENT-FUNDS u104)
(define-constant ERR-INVALID-MILESTONE u105)
(define-constant ERR-ESCROW-ALREADY-EXISTS u106)
(define-constant ERR-ESCROW-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-RELEASE-PERCENT u110)
(define-constant ERR-INVALID-REFUND-PERCENT u111)
(define-constant ERR-UPDATE-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-ESCROWS-EXCEEDED u114)
(define-constant ERR-INVALID-ESCROW-TYPE u115)
(define-constant ERR-INVALID-LOCK-PERIOD u116)
(define-constant ERR-INVALID-GRACE-PERIOD u117)
(define-constant ERR-INVALID-LOCATION u118)
(define-constant ERR-INVALID-CURRENCY u119)
(define-constant ERR-INVALID-STATUS u120)
(define-data-var next-escrow-id uint u0)
(define-data-var max-escrows uint u1000)
(define-data-var creation-fee uint u1000)
(define-data-var authority-contract (optional principal) none)
(define-map escrows
  uint
  {
    project-id: uint,
    total-funds: uint,
    released-funds: uint,
    active: bool,
    creator: principal,
    escrow-type: (string-utf8 50),
    lock-period: uint,
    grace-period: uint,
    location: (string-utf8 100),
    currency: (string-utf8 20),
    status: bool,
    min-release: uint,
    max-release: uint
  }
)
(define-map escrows-by-project
  uint
  uint)
(define-map escrow-updates
  uint
  {
    update-total-funds: uint,
    update-released-funds: uint,
    update-timestamp: uint,
    updater: principal
  }
)
(define-read-only (get-escrow (id uint))
  (map-get? escrows id)
)
(define-read-only (get-escrow-updates (id uint))
  (map-get? escrow-updates id)
)
(define-read-only (is-escrow-registered (project-id uint))
  (is-some (map-get? escrows-by-project project-id))
)
(define-private (validate-project-id (pid uint))
  (if (> pid u0)
      (ok true)
      (err ERR-INVALID-PROJECT-ID))
)
(define-private (validate-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-AMOUNT))
)
(define-private (validate-release-percent (percent uint))
  (if (and (> percent u0) (<= percent u100))
      (ok true)
      (err ERR-INVALID-RELEASE-PERCENT))
)
(define-private (validate-refund-percent (percent uint))
  (if (and (> percent u0) (<= percent u100))
      (ok true)
      (err ERR-INVALID-REFUND-PERCENT))
)
(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)
(define-private (validate-escrow-type (etype (string-utf8 50)))
  (if (or (is-eq etype "crowdfund") (is-eq etype "donation") (is-eq etype "grant"))
      (ok true)
      (err ERR-INVALID-ESCROW-TYPE))
)
(define-private (validate-lock-period (period uint))
  (if (> period u0)
      (ok true)
      (err ERR-INVALID-LOCK-PERIOD))
)
(define-private (validate-grace-period (period uint))
  (if (<= period u30)
      (ok true)
      (err ERR-INVALID-GRACE-PERIOD))
)
(define-private (validate-location (loc (string-utf8 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)
(define-private (validate-currency (cur (string-utf8 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)
(define-private (validate-min-release (min uint))
  (if (> min u0)
      (ok true)
      (err ERR-INVALID-RELEASE-PERCENT))
)
(define-private (validate-max-release (max uint))
  (if (> max u0)
      (ok true)
      (err ERR-INVALID-RELEASE-PERCENT))
)
(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)
(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)
(define-public (set-max-escrows (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-ESCROWS-EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-escrows new-max)
    (ok true)
  )
)
(define-public (set-creation-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set creation-fee new-fee)
    (ok true)
  )
)
(define-public (create-escrow
  (project-id uint)
  (escrow-type (string-utf8 50))
  (lock-period uint)
  (grace-period uint)
  (location (string-utf8 100))
  (currency (string-utf8 20))
  (min-release uint)
  (max-release uint)
)
  (let (
        (next-id (var-get next-escrow-id))
        (current-max (var-get max-escrows))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-ESCROWS-EXCEEDED))
    (try! (validate-project-id project-id))
    (try! (validate-escrow-type escrow-type))
    (try! (validate-lock-period lock-period))
    (try! (validate-grace-period grace-period))
    (try! (validate-location location))
    (try! (validate-currency currency))
    (try! (validate-min-release min-release))
    (try! (validate-max-release max-release))
    (asserts! (is-none (map-get? escrows-by-project project-id)) (err ERR-ESCROW-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get creation-fee) tx-sender authority-recipient))
    )
    (map-set escrows next-id
      {
        project-id: project-id,
        total-funds: u0,
        released-funds: u0,
        active: true,
        creator: tx-sender,
        escrow-type: escrow-type,
        lock-period: lock-period,
        grace-period: grace-period,
        location: location,
        currency: currency,
        status: true,
        min-release: min-release,
        max-release: max-release
      }
    )
    (map-set escrows-by-project project-id next-id)
    (var-set next-escrow-id (+ next-id u1))
    (print { event: "escrow-created", id: next-id })
    (ok next-id)
  )
)
(define-public (add-funds (escrow-id uint) (amount uint))
  (let ((escrow (map-get? escrows escrow-id)))
    (match escrow
      e
        (begin
          (try! (validate-amount amount))
          (asserts! (get active e) (err ERR-ESCROW-NOT-ACTIVE))
          (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
          (map-set escrows escrow-id
            (merge e { total-funds: (+ (get total-funds e) amount) })
          )
          (print { event: "funds-added", id: escrow-id, amount: amount })
          (ok true)
        )
      (err ERR-ESCROW-NOT-FOUND)
    )
  )
)
(define-public (release-funds (escrow-id uint) (percent uint))
  (let ((escrow (map-get? escrows escrow-id)))
    (match escrow
      e
        (begin
          (asserts! (is-eq (get creator e) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-release-percent percent))
          (asserts! (get active e) (err ERR-ESCROW-NOT-ACTIVE))
          (let ((release-amount (/ (* (get total-funds e) percent) u100)))
            (asserts! (>= (get total-funds e) release-amount) (err ERR-INSUFFICIENT-FUNDS))
            (try! (as-contract (stx-transfer? release-amount tx-sender (get creator e))))
            (map-set escrows escrow-id
              (merge e {
                released-funds: (+ (get released-funds e) release-amount),
                total-funds: (- (get total-funds e) release-amount)
              })
            )
            (map-set escrow-updates escrow-id
              {
                update-total-funds: (get total-funds e),
                update-released-funds: (+ (get released-funds e) release-amount),
                update-timestamp: block-height,
                updater: tx-sender
              }
            )
            (print { event: "funds-released", id: escrow-id, amount: release-amount })
            (ok true)
          )
        )
      (err ERR-ESCROW-NOT-FOUND)
    )
  )
)
(define-public (request-refund (escrow-id uint) (percent uint))
  (let ((escrow (map-get? escrows escrow-id)))
    (match escrow
      e
        (begin
          (try! (validate-refund-percent percent))
          (asserts! (not (get active e)) (err ERR-ESCROW-NOT-ACTIVE))
          (let ((refund-amount (/ (* (get total-funds e) percent) u100)))
            (asserts! (>= (get total-funds e) refund-amount) (err ERR-INSUFFICIENT-FUNDS))
            (try! (as-contract (stx-transfer? refund-amount tx-sender tx-sender)))
            (map-set escrows escrow-id
              (merge e { total-funds: (- (get total-funds e) refund-amount) })
            )
            (print { event: "refund-requested", id: escrow-id, amount: refund-amount })
            (ok true)
          )
        )
      (err ERR-ESCROW-NOT-FOUND)
    )
  )
)
(define-public (deactivate-escrow (escrow-id uint))
  (let ((escrow (map-get? escrows escrow-id)))
    (match escrow
      e
        (begin
          (asserts! (is-eq (get creator e) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (get active e) (err ERR-ESCROW-NOT-ACTIVE))
          (map-set escrows escrow-id
            (merge e { active: false })
          )
          (print { event: "escrow-deactivated", id: escrow-id })
          (ok true)
        )
      (err ERR-ESCROW-NOT-FOUND)
    )
  )
)
(define-public (get-escrow-count)
  (ok (var-get next-escrow-id))
)
(define-public (check-escrow-existence (project-id uint))
  (ok (is-escrow-registered project-id))
)