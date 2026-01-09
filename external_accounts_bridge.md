# Create a new External Account

> _Note_: If adding US external accounts, we recommend reading through the US Beneficiary Address Validation doc ([link](https://apidocs.bridge.xyz/docs/us-beneficiary-address-validation)) to avoid issues related to incorrect addresses.


## OpenAPI

````yaml https://bridge-docs.readme.io/openapi/65cfb83f5b8a790047b6a7ec post /customers/{customerID}/external_accounts
paths:
  path: /customers/{customerID}/external_accounts
  method: post
  servers:
    - url: https://api.bridge.xyz/v0
      description: The base path for all resources
  request:
    security:
      - title: ApiKey
        parameters:
          query: {}
          header:
            Api-Key:
              type: apiKey
          cookie: {}
    parameters:
      path:
        customerID:
          schema:
            - type: string
              required: true
              description: A UUID that uniquely identifies a resource
              maxLength: 42
              minLength: 1
      query:
        limit:
          schema:
            - type: integer
              description: The number of items to return (default of 10, max of 100)
        starting_after:
          schema:
            - type: string
              description: >-
                This is an external account id. If this is specified, the next
                page that starts with an external account right AFTER the
                specified external account id on the external account timeline,
                which is always ordered from the newest to the oldest by
                creation time, will be returned. This also implies that external
                accounts older than the specified external account id will be
                returned (shouldn't be set if ending_before is set)
        ending_before:
          schema:
            - type: string
              description: >-
                This is an external account id. If this is specified, the
                previous page that ends with an external account right BEFORE
                the specified external account id on the external account
                timeline, which is always ordered from the newest to the oldest
                by creation time, will be returned. This also implies that
                external accounts newer than the specified external account id
                will be returned (shouldn't be set if starting_after is set)
      header:
        Idempotency-Key:
          schema:
            - type: string
              required: true
      cookie: {}
    body:
      application/json:
        schemaArray:
          - type: object
            properties:
              id:
                allOf:
                  - &ref_0
                    $ref: '#/components/schemas/Id'
                    readOnly: true
              currency:
                allOf:
                  - &ref_1
                    description: >-
                      Currency associated with the bank account. Default is
                      `usd`. When `eur` is specified, the account type must be
                      `iban`
                    $ref: '#/components/schemas/EuroInclusiveFiatCurrency'
              bank_name:
                allOf:
                  - &ref_2
                    description: Bank name of the account (e.g. "Chase")
                    type: string
                    minLength: 1
                    maxLength: 256
              account_owner_name:
                allOf:
                  - &ref_3
                    description: >
                      Owner of the account Bank Account (e.g. "John Doe"). For
                      ach or wire transfers, this field must be at least 3
                      characters, at most 35 characters, and follow either of
                      the following regex patterns:

                      - ach: `^(?!\s*$)[\x20-\x7E]*$`

                      - wire: ```^[ \w!"#$%&'()+,\-./:;<=>?@\\_`~]*$```
                    type: string
                    minLength: 1
                    maxLength: 256
              account_number:
                allOf:
                  - &ref_4
                    writeOnly: true
                    description: >-
                      Account number of your bank account. This field is getting
                      deprecated in favor of the `account.account_number` field
                      for US accounts.
                    type: string
                    minLength: 12
              routing_number:
                allOf:
                  - &ref_5
                    writeOnly: true
                    description: >-
                      Routing number of your bank account. This field is getting
                      deprecated in favor of the `account.routing_number` field
                      for US accounts.
                    type: string
                    minLength: 9
              account_type:
                allOf:
                  - &ref_6
                    description: Type of the bank account. The default is `us`
                    $ref: '#/components/schemas/BankAccountNumberType'
              iban:
                allOf:
                  - &ref_7
                    description: >-
                      IBAN bank account information. Required when the
                      `account_type` is `iban`.
                    $ref: '#/components/schemas/IbanBankAccount'
              account:
                allOf:
                  - &ref_8
                    description: >-
                      US bank account information. Required when the
                      `account_type` is `us`. However, the top-level
                      `account_number` and `routing_number` fields in
                      deprecation will continue to be supported.
                    $ref: '#/components/schemas/UsBankAccount'
              swift:
                allOf:
                  - &ref_9
                    description: >-
                      SWIFT bank account information. Required when using SWIFT
                      payment rails. Supported account types are `iban` and
                      `unknown`.
                    $ref: '#/components/schemas/SwiftBankAccount'
              clabe:
                allOf:
                  - &ref_10
                    description: >-
                      Mexican CLABE bank account information for SPEI payment
                      rails. Required when account type is `clabe`.
                    $ref: '#/components/schemas/ClabeBankAccount'
              account_owner_type:
                allOf:
                  - &ref_11
                    description: >-
                      The type of the account ownership. Required when the
                      `account_type` is `iban`. For `individual` ownership,
                      `first_name` and `last_name` are required. For `business`
                      ownership, `business_name` is required.
                    $ref: '#/components/schemas/BankAccountOwnerType'
              first_name:
                allOf:
                  - &ref_12
                    type: string
                    description: >-
                      First name of the individual account holder. Required when
                      the `account_owner_type` is `individual`
              last_name:
                allOf:
                  - &ref_13
                    type: string
                    description: >-
                      Last name of the individual account holder. Required when
                      the `account_owner_type` is `individual`
              business_name:
                allOf:
                  - &ref_14
                    type: string
                    description: >-
                      Business name of the business account holder. Required
                      when the `account_owner_type` is `business`
              address:
                allOf:
                  - &ref_15
                    writeOnly: true
                    description: >-
                      Address of the beneficiary of this account. Please ensure
                      the address is valid (Google Maps is good for this). US
                      addresses used to receive wires must include a street
                      number.
                    $ref: '#/components/schemas/ExternalAccountAddress'
            required: true
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - iban
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              currency:
                allOf:
                  - *ref_1
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              account_number:
                allOf:
                  - *ref_4
              routing_number:
                allOf:
                  - *ref_5
              account_type:
                allOf:
                  - *ref_6
              iban:
                allOf:
                  - *ref_7
              account:
                allOf:
                  - *ref_8
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
              account_owner_type:
                allOf:
                  - *ref_11
              first_name:
                allOf:
                  - *ref_12
              last_name:
                allOf:
                  - *ref_13
              business_name:
                allOf:
                  - *ref_14
              address:
                allOf:
                  - *ref_15
            required: true
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - account
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              currency:
                allOf:
                  - *ref_1
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              account_number:
                allOf:
                  - *ref_4
              routing_number:
                allOf:
                  - *ref_5
              account_type:
                allOf:
                  - *ref_6
              iban:
                allOf:
                  - *ref_7
              account:
                allOf:
                  - *ref_8
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
              account_owner_type:
                allOf:
                  - *ref_11
              first_name:
                allOf:
                  - *ref_12
              last_name:
                allOf:
                  - *ref_13
              business_name:
                allOf:
                  - *ref_14
              address:
                allOf:
                  - *ref_15
            required: true
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - swift
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              currency:
                allOf:
                  - *ref_1
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              account_number:
                allOf:
                  - *ref_4
              routing_number:
                allOf:
                  - *ref_5
              account_type:
                allOf:
                  - *ref_6
              iban:
                allOf:
                  - *ref_7
              account:
                allOf:
                  - *ref_8
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
              account_owner_type:
                allOf:
                  - *ref_11
              first_name:
                allOf:
                  - *ref_12
              last_name:
                allOf:
                  - *ref_13
              business_name:
                allOf:
                  - *ref_14
              address:
                allOf:
                  - *ref_15
            required: true
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - clabe
        examples:
          example:
            value:
              currency: usd
              bank_name: <string>
              account_owner_name: <string>
              account_number: <string>
              routing_number: <string>
              account_type: us
              iban:
                account_number: <string>
                bic: <string>
                country: <string>
              account:
                account_number: <string>
                routing_number: <string>
                checking_or_savings: checking
              swift:
                account:
                  account_number: <string>
                  bic: <string>
                  country: <string>
                address:
                  street_line_1: <string>
                  street_line_2: <string>
                  city: <string>
                  state: <string>
                  postal_code: <string>
                  country: <string>
                category: <string>
                purpose_of_funds:
                  - <string>
                short_business_description: <string>
              clabe:
                account_number: <string>
              account_owner_type: individual
              first_name: <string>
              last_name: <string>
              business_name: <string>
              address:
                street_line_1: <string>
                street_line_2: <string>
                city: <string>
                state: <string>
                postal_code: <string>
                country: <string>
        description: New External Account object to be created
  response:
    '201':
      application/json:
        schemaArray:
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              customer_id:
                allOf:
                  - &ref_16
                    description: >-
                      The id of the Bridge customer that this External Account
                      belongs to
                    type: string
                    minLength: 1
                    readOnly: true
              currency:
                allOf:
                  - *ref_1
                  - &ref_17
                    description: Currency associated with the bank account.
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              last_4:
                allOf:
                  - &ref_18
                    description: >-
                      Last 4 digits of the bank account number for `us` account
                      type. This field is getting deprecated in favor of the
                      `account.last_4` field
                    type: string
                    minLength: 1
                    readOnly: true
                    deprecated: true
              account_type:
                allOf:
                  - *ref_6
                  - &ref_19
                    description: Type of the bank account.
              iban:
                allOf:
                  - *ref_7
                  - &ref_20
                    description: >-
                      IBAN bank account information. It's populated when the
                      `account_type` is `iban`.
              account:
                allOf:
                  - *ref_8
                  - &ref_21
                    description: >-
                      US bank account information. It's populated when the
                      `account_type` is `us`
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
                  - &ref_22
                    description: >-
                      CLABE bank account information for the SPEI (Mexican)
                      payment rail. It's populated when the `account_type` is
                      `clabe`.
              account_owner_type:
                allOf:
                  - *ref_11
                  - &ref_23
                    description: Type of the account ownership
              first_name:
                allOf:
                  - *ref_12
                  - &ref_24
                    description: First name of the individual account owner
              last_name:
                allOf:
                  - *ref_13
                  - &ref_25
                    description: Last name of the individual account owner
              business_name:
                allOf:
                  - *ref_14
                  - &ref_26
                    description: Business name of the business account owner
              address:
                allOf:
                  - *ref_15
              created_at:
                allOf:
                  - &ref_27
                    readOnly: true
                    type: string
                    description: Time of creation of the External Account
                    format: date-time
              updated_at:
                allOf:
                  - &ref_28
                    readOnly: true
                    type: string
                    description: Time of last update of the External Account
                    format: date-time
              active:
                allOf:
                  - &ref_29
                    readOnly: true
                    type: boolean
                    description: Whether or not this External Account is active
              beneficiary_address_valid:
                allOf:
                  - &ref_30
                    readOnly: true
                    type: boolean
                    description: >-
                      Whether the beneficiary address is valid. A valid
                      beneficiary address is required for all US External
                      Accounts
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - currency
              - customer_id
              - account_type
              - created_at
              - updated_at
              - active
              - iban
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              customer_id:
                allOf:
                  - *ref_16
              currency:
                allOf:
                  - *ref_1
                  - *ref_17
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              last_4:
                allOf:
                  - *ref_18
              account_type:
                allOf:
                  - *ref_6
                  - *ref_19
              iban:
                allOf:
                  - *ref_7
                  - *ref_20
              account:
                allOf:
                  - *ref_8
                  - *ref_21
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
                  - *ref_22
              account_owner_type:
                allOf:
                  - *ref_11
                  - *ref_23
              first_name:
                allOf:
                  - *ref_12
                  - *ref_24
              last_name:
                allOf:
                  - *ref_13
                  - *ref_25
              business_name:
                allOf:
                  - *ref_14
                  - *ref_26
              address:
                allOf:
                  - *ref_15
              created_at:
                allOf:
                  - *ref_27
              updated_at:
                allOf:
                  - *ref_28
              active:
                allOf:
                  - *ref_29
              beneficiary_address_valid:
                allOf:
                  - *ref_30
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - currency
              - customer_id
              - account_type
              - created_at
              - updated_at
              - active
              - account
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              customer_id:
                allOf:
                  - *ref_16
              currency:
                allOf:
                  - *ref_1
                  - *ref_17
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              last_4:
                allOf:
                  - *ref_18
              account_type:
                allOf:
                  - *ref_6
                  - *ref_19
              iban:
                allOf:
                  - *ref_7
                  - *ref_20
              account:
                allOf:
                  - *ref_8
                  - *ref_21
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
                  - *ref_22
              account_owner_type:
                allOf:
                  - *ref_11
                  - *ref_23
              first_name:
                allOf:
                  - *ref_12
                  - *ref_24
              last_name:
                allOf:
                  - *ref_13
                  - *ref_25
              business_name:
                allOf:
                  - *ref_14
                  - *ref_26
              address:
                allOf:
                  - *ref_15
              created_at:
                allOf:
                  - *ref_27
              updated_at:
                allOf:
                  - *ref_28
              active:
                allOf:
                  - *ref_29
              beneficiary_address_valid:
                allOf:
                  - *ref_30
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - currency
              - customer_id
              - account_type
              - created_at
              - updated_at
              - active
              - swift
          - type: object
            properties:
              id:
                allOf:
                  - *ref_0
              customer_id:
                allOf:
                  - *ref_16
              currency:
                allOf:
                  - *ref_1
                  - *ref_17
              bank_name:
                allOf:
                  - *ref_2
              account_owner_name:
                allOf:
                  - *ref_3
              last_4:
                allOf:
                  - *ref_18
              account_type:
                allOf:
                  - *ref_6
                  - *ref_19
              iban:
                allOf:
                  - *ref_7
                  - *ref_20
              account:
                allOf:
                  - *ref_8
                  - *ref_21
              swift:
                allOf:
                  - *ref_9
              clabe:
                allOf:
                  - *ref_10
                  - *ref_22
              account_owner_type:
                allOf:
                  - *ref_11
                  - *ref_23
              first_name:
                allOf:
                  - *ref_12
                  - *ref_24
              last_name:
                allOf:
                  - *ref_13
                  - *ref_25
              business_name:
                allOf:
                  - *ref_14
                  - *ref_26
              address:
                allOf:
                  - *ref_15
              created_at:
                allOf:
                  - *ref_27
              updated_at:
                allOf:
                  - *ref_28
              active:
                allOf:
                  - *ref_29
              beneficiary_address_valid:
                allOf:
                  - *ref_30
            refIdentifier: '#/components/schemas/ExternalAccount'
            requiredProperties:
              - account_owner_name
              - id
              - currency
              - customer_id
              - account_type
              - created_at
              - updated_at
              - active
              - clabe
        examples:
          SuccessfulExternalAccountResponse:
            summary: A successful External Account object
            value:
              id: ea_123
              account_type: us
              currency: usd
              customer_id: cust_123
              account_owner_name: John Doe
              bank_name: Wells Fargo
              last_4: '1111'
              active: true
              beneficiary_address_valid: true
              account:
                last_4: '1111'
                routing_number: '121000248'
                checking_or_savings: checking
              created_at: '2020-01-01T00:00:00.000Z'
              updated_at: '2020-01-02T00:00:00.000Z'
          SuccessfulIbanExternalAccountResponse:
            summary: A successful iban External Account object
            value:
              id: ea_123
              customer_id: cust_123
              account_type: iban
              currency: eur
              account_owner_name: John Doe
              bank_name: AAC CAPITAL PARTNERS LIMITED
              active: true
              iban:
                last_4: '5981'
                bic: BARBGB2LLEI
                country: NLD
              account_owner_type: individual
              first_name: John
              last_name: Doe
              created_at: '2020-01-01T00:00:00.000Z'
              updated_at: '2020-01-02T00:00:00.000Z'
        description: External Account object created
    '400':
      application/json:
        schemaArray:
          - type: object
            properties:
              code:
                allOf:
                  - &ref_31
                    type: string
                    minLength: 1
                    maxLength: 256
              message:
                allOf:
                  - &ref_32
                    type: string
                    minLength: 1
                    maxLength: 512
              source:
                allOf:
                  - &ref_33
                    title: ErrorSource
                    required:
                      - location
                      - key
                    properties:
                      location:
                        type: string
                        enum:
                          - path
                          - query
                          - body
                          - header
                      key:
                        type: string
                        description: >-
                          Comma separated names of the properties or parameters
                          causing the error
            refIdentifier: '#/components/schemas/Error'
            requiredProperties: &ref_34
              - code
              - message
        examples:
          BadCustomerRequestErrorExample:
            summary: Bad customer request
            value:
              code: bad_customer_request
              message: fields missing from customer body.
              name: first_name,ssn
        description: Request containing missing or invalid parameters.
    '401':
      application/json:
        schemaArray:
          - type: object
            properties:
              code:
                allOf:
                  - *ref_31
              message:
                allOf:
                  - *ref_32
              source:
                allOf:
                  - *ref_33
            refIdentifier: '#/components/schemas/Error'
            requiredProperties: *ref_34
        examples:
          MissingTokenError:
            summary: No Api-Key header
            description: The header may be missing or misspelled.
            value:
              code: required
              location: header
              name: Api-Key
              message: Missing Api-Key header
          InvalidTokenError:
            summary: Invalid key in Api-Key header
            value:
              code: invalid
              location: header
              name: Api-Key
              message: Invalid Api-Key header
        description: Missing or invalid API key
    '500':
      application/json:
        schemaArray:
          - type: object
            properties:
              code:
                allOf:
                  - *ref_31
              message:
                allOf:
                  - *ref_32
              source:
                allOf:
                  - *ref_33
            refIdentifier: '#/components/schemas/Error'
            requiredProperties: *ref_34
        examples:
          UnexpectedError:
            summary: An unexpected error
            value:
              errors:
                - code: unexpected
                  message: An expected error occurred, you may try again later
        description: Unexpected error. User may try and send the request again.
  deprecated: false
  type: path
components:
  schemas:
    Id:
      description: A UUID that uniquely identifies a resource
      type: string
      pattern: '[a-z0-9]*'
      minLength: 1
      maxLength: 42
    Address:
      required:
        - street_line_1
        - country
        - city
      properties:
        street_line_1:
          type: string
          minLength: 4
        street_line_2:
          type: string
          minLength: 1
        city:
          type: string
          minLength: 1
        state:
          type: string
          description: ISO 3166-2 subdivision code. Must be supplied for US addresses.
          minLength: 1
          maxLength: 3
        postal_code:
          type: string
          description: Must be supplied for countries that use postal codes.
          minLength: 1
        country:
          description: Three-letter alpha-3 country code as defined in the ISO 3166-1 spec.
          type: string
          minLength: 3
          maxLength: 3
    ExternalAccountAddress:
      required:
        - street_line_1
        - country
        - city
      properties:
        street_line_1:
          type: string
          minLength: 4
          maxLength: 35
        street_line_2:
          type: string
          maxLength: 35
        city:
          type: string
          minLength: 1
        state:
          type: string
          description: ISO 3166-2 subdivision code. Must be supplied for US addresses.
          minLength: 1
          maxLength: 3
        postal_code:
          type: string
          description: Must be supplied for countries that use postal codes.
          minLength: 1
        country:
          description: Three-letter alpha-3 country code as defined in the ISO 3166-1 spec.
          type: string
          minLength: 3
          maxLength: 3
    IbanBankAccount:
      required:
        - account_number
        - country
        - last_4
      properties:
        account_number:
          type: string
          description: >-
            The International Bank Account Number (IBAN) that will be used to
            send the funds
          minLength: 1
          writeOnly: true
        bic:
          type: string
          description: The Bank Identifier Code (BIC) that will be used to send the funds
          minLength: 1
        country:
          description: >-
            Country in which the bank account is located. It's a three-letter
            alpha-3 country code as defined in the ISO 3166-1 spec.
          type: string
          minLength: 3
          maxLength: 3
        last_4:
          description: Last 4 digits of the bank account number
          minLength: 1
          type: string
          readOnly: true
    ClabeBankAccount:
      required:
        - account_number
        - last_4
      properties:
        account_number:
          type: string
          description: The CLABE account number of the bank account
          minLength: 18
          maxLength: 18
          writeOnly: true
        last_4:
          description: Last 4 digits of the CLABE
          minLength: 4
          maxLength: 4
          type: string
          readOnly: true
    UsBankAccount:
      required:
        - account_number
        - routing_number
        - last_4
      properties:
        account_number:
          type: string
          description: The bank account number
          minLength: 1
          writeOnly: true
        routing_number:
          type: string
          description: The bank routing number
          minLength: 9
          maxLength: 9
        last_4:
          description: Last 4 digits of the bank account number
          minLength: 1
          type: string
          readOnly: true
        checking_or_savings:
          $ref: '#/components/schemas/CheckingOrSavingsType'
    SwiftBankAccount:
      required:
        - account
        - address
        - category
        - purpose_of_funds
        - short_business_description
      properties:
        account:
          oneOf:
            - $ref: '#/components/schemas/IbanBankAccount'
            - $ref: '#/components/schemas/UnknownBankAccount'
        address:
          description: The bank address
          $ref: '#/components/schemas/Address'
        category:
          description: >-
            The context of business operations. Can be `client`,
            `parent_company`, `subsidiary`, or `supplier`
          $ref: '#/components/schemas/SwiftCategory'
        purpose_of_funds:
          description: >-
            The nature of the transactions this account will participate in. Can
            be `intra_group_transfer`, `invoice_for_goods_and_services`
          type: array
          minItems: 1
          items:
            $ref: '#/components/schemas/SwiftPurposeOfFunds'
        short_business_description:
          description: How the business uses the funds
          type: string
    UnknownBankAccount:
      required:
        - account_number
        - bic
      properties:
        account_number:
          type: string
          description: The number of the bank account
          minLength: 1
          writeOnly: true
        bic:
          type: string
          description: The Bank Identifier Code (BIC) of the bank account
          minLength: 1
        last_4:
          description: Last 4 digits of the bank account number
          minLength: 1
          type: string
          readOnly: true
    SwiftCategory:
      type: string
      description: >-
        The category of the Swift account. Can be `client`, `parent_company`,
        `subsidiary`, or `supplier`
    SwiftPurposeOfFunds:
      type: string
      description: >-
        The purpose of funds for the Swift account. Can be
        `intra_group_transfer`, `invoice_for_goods_and_services`
    BankAccountNumberType:
      type: string
      enum:
        - us
        - iban
        - clabe
        - unknown
    CheckingOrSavingsType:
      description: >-
        Determines whether the US account is treated as checking or savings. All
        US accounts will be treated as checking by default.
      type: string
      enum:
        - checking
        - savings
    BankAccountOwnerType:
      type: string
      enum:
        - individual
        - business
    EuroInclusiveFiatCurrency:
      type: string
      enum:
        - usd
        - eur
        - mxn

````