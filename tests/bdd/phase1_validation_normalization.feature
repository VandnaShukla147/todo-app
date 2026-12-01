@phase1 @e2 @api @regression
Feature: Backend validation and normalization rules (E2)
  In order to keep data consistent and prevent invalid records
  As an API consumer
  I want create/update endpoints to validate inputs and normalize accepted values

  Background:
    Given the API server is running

  @positive
  Scenario Outline: Create todo normalizes and defaults inputs
    When I POST "/api/todos" with JSON:
      | title    | <title>    |
      | category | <category> |
      | priority | <priority> |
    Then the response status should be 201
    And the response JSON should contain title "<expectedTitle>"
    And the response JSON should contain category "<expectedCategory>"
    And the response JSON should contain priority "<expectedPriority>"

    Examples:
      | title     | category   | priority | expectedTitle | expectedCategory | expectedPriority |
      |   Buy milk  |   Work   | HIGH     | Buy milk      | Work             | high            |

  @boundary @negative
  Scenario: Create todo rejects blank title
    When I POST "/api/todos" with JSON:
      | title |     |
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.details.fields.title "is required and must be a non-empty string"

  @negative
  Scenario: Create todo rejects non-string category
    When I POST "/api/todos" with JSON:
      | title    | Task |
      | category | 123  |
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.details.fields.category "must be a string"

  @negative
  Scenario: Create todo rejects invalid priority
    When I POST "/api/todos" with JSON:
      | title    | Task |
      | priority | urgent |
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
    And the response JSON should contain error.details.fields.priority "must be one of: low, medium, high"

  @negative
  Scenario: Update todo rejects malformed numeric id
    When I PUT "/api/todos/1junk" with JSON:
      | title | x |
    Then the response status should be 400
    And the response JSON should contain error.code "BAD_REQUEST"
