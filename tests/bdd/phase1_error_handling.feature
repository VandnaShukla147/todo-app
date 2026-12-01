@phase1 @e1 @api @regression
Feature: Standard API error envelope (E1)
  In order to provide consistent user-visible feedback and stable contracts
  As an API consumer
  I want all API errors to use a standard envelope with appropriate status codes

  Background:
    Given the API server is running

  @positive
  Scenario: Unknown query parameter returns 400 with BAD_REQUEST envelope
    When I GET "/api/todos?foo=bar"
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.message "Invalid request"
    And the response JSON should contain error.details.fields.foo "unknown query parameter"

  @negative
  Scenario: Repeated query parameter returns 400 with BAD_REQUEST envelope
    When I GET "/api/todos?search=one&search=two"
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.details.fields.search "must be a string"

  @negative
  Scenario: Invalid JSON request body returns 400 with BAD_REQUEST envelope
    When I POST "/api/todos" with raw body "{invalidJson" and content type "application/json"
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.message "Invalid JSON request body"

  @negative
  Scenario: Unknown route returns 404 with NOT_FOUND envelope
    When I GET "/api/does-not-exist"
    Then the response status should be 404
    And the response JSON should contain error.code "NOT_FOUND"
    And the response JSON should contain error.message "Route not found"
