@phase1 @e1 @api @bdd
Feature: Standard API error envelope (E1)
  The API must return a consistent error envelope for all non-2xx responses.

  Background:
    Given the API base URL is configured

  @positive @regression
  Scenario: Unknown route returns NOT_FOUND error envelope
    When I send a GET request to "/api/does-not-exist"
    Then the response status should be 404
    And the response JSON should match the error envelope
    And the error code should be "NOT_FOUND"
    And the error message should be "Route not found"
    And the error details should include method and path

  @negative @regression
  Scenario Outline: Invalid JSON body returns BAD_REQUEST error envelope
    When I send a <method> request to "/api/todos" with raw body "{invalid_json" and header "Content-Type: application/json"
    Then the response status should be 400
    And the response JSON should match the error envelope
    And the error code should be "BAD_REQUEST"
    And the error message should be "Invalid JSON request body"

    Examples:
      | method |
      | POST   |
      | PUT    |

  @negative @regression
  Scenario: Server returns INTERNAL_SERVER_ERROR envelope for unhandled errors
    Given an unhandled server error is triggered
    When I send a GET request to "/api/todos"
    Then the response status should be 500
    And the response JSON should match the error envelope
    And the error code should be "INTERNAL_SERVER_ERROR"
    And the error message should be "Internal server error"
    And the error details should be absent
